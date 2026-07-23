
import React, { useState, useEffect } from 'react';
import { AuthPage } from './pages/AuthPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { MockTestPage } from './pages/MockTestPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LiveClassPage } from './pages/LiveClassPage';
import { AdminPage } from './pages/AdminPage';
import { GamesPage } from './pages/GamesPage';
import { LearningRepoPage } from './pages/LearningRepoPage';
import { SmartRepoPage } from './pages/SmartRepoPage';
import { ClassesPage } from './pages/ClassesPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { PublicChatPage } from './pages/PublicChatPage';
import { APP_ID, ACCOUNT_COLLECTIONS, LEGACY_APP_IDS } from './constants';
import { db, auth, firebase } from './services/firebase';
import { UserProfile, VipPackage } from './types';
import { BookOpen, Video, AppWindow, Settings, Users, FileText, LogOut, GraduationCap, Star, MessageCircle, MessageSquare, PenTool, Baby, Link, Landmark, Wallet, PlusCircle, ClipboardList, Edit3, LayoutGrid, ExternalLink as ExternalIcon, FolderOpen, Brain, MonitorPlay, ShieldCheck, Eye, EyeOff, ChevronDown, Bell, HelpCircle, Save, Plus, Trash2, Menu, X, Camera, Sparkles } from 'lucide-react';
import { Modal } from './components/Modal';
import { MessagesModal } from './components/MessagesModal';
import { motion, AnimatePresence } from 'motion/react';

const POSITIVE_COMMENTS_POOL = [
    "Ứng dụng tạo đề và học tập cực kỳ thông minh, giao diện dễ sử dụng và tính năng phong phú!",
    "Hệ thống hỗ trợ giảng dạy và ôn thi xuất sắc, mình rất thích kho học liệu và đề thi ở đây.",
    "Tính năng tạo đề thi và chấm điểm tự động tiết kiệm rất nhiều thời gian, đánh giá 5 sao chất lượng!",
    "Trải nghiệm mượt mà, tiện lợi cho cả giáo viên lẫn học sinh. Cảm ơn BQT đã phát triển nền tảng tuyệt vời này.",
    "Mọi tính năng đều hoạt động hiệu quả, giao diện hiện đại và trực quan. Chúc trang web ngày càng phát triển!",
    "Kho đề thi chuẩn cấu trúc, làm bài trực tuyến rất tiện lợi và chính xác. Đánh giá 5 sao tuyệt đối!",
    "Sản phẩm hỗ trợ giáo dục rất tâm huyết, tính năng thi thử và lưu trữ bài làm siêu xịn xò.",
    "Hệ thống đáp ứng xuất sắc nhu cầu dạy và học trực tuyến, tốc độ mượt mà không bị giật lag.",
    "Giao diện thân thiện, đề thi đa dạng phong phú. Dành tặng 5 sao cho chất lượng tuyệt vời!",
    "Rất hài lòng với nền tảng này, hỗ trợ tạo đề thi trắc nghiệm và tự luận cực kỳ chuyên nghiệp.",
    "Ứng dụng thông minh hàng đầu, việc ôn luyện thi cử trở nên đơn giản và hiệu quả hơn rất nhiều.",
    "Rất cảm ơn Ban Quản trị đã tạo ra một hệ thống học tập đỉnh cao như thế này cho cộng đồng!",
    "Giao diện thiết kế khoa học, bài tập phân loại rõ ràng, làm bài xong có kết quả chi tiết rất thích.",
    "Tính năng ngân hàng câu hỏi và tạo đề minh họa cực kỳ hữu ích cho công tác luyện thi.",
    "Hệ thống chạy mượt trên cả máy tính và điện thoại, xứng đáng là công cụ học tập số 1 hiện nay."
];

const getPositiveCommentForUser = (uid: string, index?: number): string => {
    if (typeof index === 'number' && index >= 0) {
        return POSITIVE_COMMENTS_POOL[index % POSITIVE_COMMENTS_POOL.length];
    }
    let hash = 0;
    for (let i = 0; i < uid.length; i++) {
        hash = (hash << 5) - hash + uid.charCodeAt(i);
        hash |= 0;
    }
    const idx = Math.abs(hash) % POSITIVE_COMMENTS_POOL.length;
    return POSITIVE_COMMENTS_POOL[idx];
};

const getRandomRatingDate = (seedStr?: string): Date => {
    const start = new Date(2025, 9, 1, 8, 0, 0).getTime(); // Tháng 10 năm 2025
    const end = Date.now(); // Thời điểm hiện tại
    let rand = Math.random();
    if (seedStr) {
        let hash = 0;
        for (let i = 0; i < seedStr.length; i++) {
            hash = (hash << 5) - hash + seedStr.charCodeAt(i);
            hash |= 0;
        }
        rand = Math.abs(hash % 10000) / 10000;
    }
    const timestamp = start + rand * (end - start);
    return new Date(timestamp);
};

const App: React.FC = () => {
    const [user, setUser] = useState<UserProfile | null>(() => {
        const saved = localStorage.getItem('mathai_profile');
        return saved ? JSON.parse(saved) : null;
    });
    
    const [loading, setLoading] = useState(!user); 
    const [view, setView] = useState('resources');
    const [vipPackages, setVipPackages] = useState<VipPackage[]>([]);
    const [onlineCount, setOnlineCount] = useState(0);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [showDepositModal, setShowDepositModal] = useState(false);
    const [depositAmount, setDepositAmount] = useState(10000);
    const [selectedPkgForPay, setSelectedPkgForPay] = useState<VipPackage | null>(null);
    
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [profileName, setProfileName] = useState('');
    const [profileSchool, setProfileSchool] = useState('');
    const [profilePhone, setProfilePhone] = useState('');
    const [profileAvatarUrl, setProfileAvatarUrl] = useState('');
    const [profilePassword, setProfilePassword] = useState('');
    const [showProfilePassword, setShowProfilePassword] = useState(false);
    const avatarFileInputRef = React.useRef<HTMLInputElement>(null);
    
    const [configLinks, setConfigLinks] = useState({
        thcsLink: '',
        primaryLink: '',
        createExamLink: '',
        learningRepoLink: '',
        smartRepoLink: '',
        elearningLink: '',
        conductLink: '',
        guideLink: '',
        zaloLink: '',
        smartExamLink: '',
        edubankProLink: '',
        quizAiLink: '',
        liveTestLink: '',
        marqueeText: '',
        marqueeSpeed: 'slow',
        marqueeEnabled: true,
        autoRatingEnabled: true
    });
    const [isGeneratingAutoRatings, setIsGeneratingAutoRatings] = useState(false);
    const [systemYear, setSystemYear] = useState('2025 - 2026');
    const [guideLinksList, setGuideLinksList] = useState<{ title: string, url: string }[]>([]);
    const [showGuideDropdown, setShowGuideDropdown] = useState(false);
    const [showGuideModal, setShowGuideModal] = useState(false);
    const [editableGuides, setEditableGuides] = useState<{ title: string, url: string }[]>([]);
    const [newGuideTitle, setNewGuideTitle] = useState('');
    const [newGuideUrl, setNewGuideUrl] = useState('');
    const [isSavingGuides, setIsSavingGuides] = useState(false);
    const [showZaloModal, setShowZaloModal] = useState(false);
    const [tempZaloLink, setTempZaloLink] = useState('');
    const [isSavingZalo, setIsSavingZalo] = useState(false);

    const [showRatingModal, setShowRatingModal] = useState(false);
    const [showNotificationModal, setShowNotificationModal] = useState(false);
    const [showMessagesModal, setShowMessagesModal] = useState(false);
    const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
    
    const [userRating, setUserRating] = useState<number>(5);
    const [userComment, setUserComment] = useState('');
    const [allRatings, setAllRatings] = useState<{ id: string, name: string, school: string, rating: number, comment: string, createdAt: any }[]>([]);
    const [announcements, setAnnouncements] = useState<{ id: string, title: string, content: string, createdAt: any, important?: boolean }[]>([]);
    const [hasNewAnnouncements, setHasNewAnnouncements] = useState(false);
    const [showMobileMenu, setShowMobileMenu] = useState(false);
    const [expandedAnnouncementId, setExpandedAnnouncementId] = useState<string | null>(null);

    // State variables for adding subscription packages (Admin only)
    const [showAddVipPackageForm, setShowAddVipPackageForm] = useState(false);
    const [newVipName, setNewVipName] = useState('');
    const [newVipPrice, setNewVipPrice] = useState<number>(0);
    const [newVipDurationDays, setNewVipDurationDays] = useState<number>(30);
    const [newVipAssignmentQuota, setNewVipAssignmentQuota] = useState<number>(10);
    const [newVipClassQuota, setNewVipClassQuota] = useState<number>(5);
    const [newVipAttemptQuota, setNewVipAttemptQuota] = useState<number>(50);

    const [bannerIndex, setBannerIndex] = useState(0);

    const bannerLines = React.useMemo(() => [
        "✨ Web được phát triển bởi Nông Xuân Khánh - THPT Ba Sơn ✨",
        "📚 Nơi lưu trữ kho học liệu vô hạn, cập nhật liên tục mỗi ngày 📚",
        "🚀 Hệ thống học tập thông minh & tương tác đỉnh cao của thời đại mới 🚀",
        "🔥 Học liệu số chuẩn hóa Kết nối tri thức & Cánh diều đầy đủ mọi lớp học 🔥",
        "🧠 Ứng dụng công nghệ AI thông minh tối ưu hóa giảng dạy & học tập 🧠",
        "🌟 Nâng tầm tri thức - Kiến tạo tương lai rực rỡ cho thế hệ học sinh 🌟",
        "🎯 Khám phá kho game học tập, tiện ích lớp học và slide bài giảng chất lượng cao 🎯",
        "💎 Đầy đủ giáo án, đề thi, tư liệu giảng dạy cực kỳ chất lượng dành cho giáo viên 💎",
        "💻 Độc quyền các ứng dụng tương tác hiện đại bậc nhất giúp kích thích tư duy 💻",
        "🎉 Trải nghiệm học tập không giới hạn và bứt phá điểm số vượt trội cùng chúng tôi 🎉"
    ], []);

    useEffect(() => {
        const interval = setInterval(() => {
            setBannerIndex((prev) => (prev + 1) % bannerLines.length);
        }, 4000);
        return () => clearInterval(interval);
    }, [bannerLines.length]);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (authUser) => {
            if (authUser) {
                const saved = localStorage.getItem('mathai_user');
                if (saved) {
                    const { u, isAdmin, sourceAppId } = JSON.parse(saved);
                    if (isAdmin) {
                        const adminProfile: UserProfile = { 
                            uid: 'admin', name: "Nông Xuân Khánh", role: 'admin', school: 'THPT Ba Sơn', tier: 'diamond', balance: 999999, 
                            purchased: [], quotaUsed: {}, assignmentsUsed: 0, assignmentQuota: 999, copyQuota: 999, appQuota: 999, downloadQuota: 999, attemptQuota: 999, classQuota: 999,
                            copiesUsed: 0, appsUsed: 0, downloadsUsed: 0, attemptsUsed: 0, classesUsed: 0
                        } as any;
                        setUser(adminProfile);
                        setLoading(false);
                        return;
                    }
                    const activeId = sourceAppId || APP_ID;
                    db.doc(`artifacts/${activeId}/public/data/system_users/${u}`).onSnapshot((snap) => {
                        if (snap.exists) {
                            const data = snap.data();
                            const fullProfile = { 
                                uid: u, 
                                ...data,
                                school: (!data.school || data.school === 'Hệ thống') ? 'THPT Ba Sơn' : data.school,
                                _appSource: activeId
                            } as UserProfile;
                            setUser(fullProfile);
                            localStorage.setItem('mathai_profile', JSON.stringify(fullProfile));
                        }
                        setLoading(false);
                    }, () => setLoading(false));
                } else {
                    setLoading(false);
                }
            } else {
                const saved = localStorage.getItem('mathai_user');
                if (saved) {
                    try {
                        // Restore anonymous session automatically
                        await auth.signInAnonymously();
                    } catch (e) {
                        console.error("Auto sign in failed:", e);
                        setUser(null);
                        localStorage.removeItem('mathai_profile');
                        setLoading(false);
                    }
                } else {
                    setUser(null);
                    localStorage.removeItem('mathai_profile');
                    setLoading(false);
                }
            }
        });
        return () => unsubscribe();
    }, []);

    // Real-time Presence Heartbeat: Theo dõi sự hiện diện người dùng chuẩn thời gian thực
    useEffect(() => {
        if (!user) return;

        const sendPresenceHeartbeat = async () => {
            try {
                const now = firebase.firestore.FieldValue.serverTimestamp();
                if (user.uid === 'admin') {
                    await db.doc(`artifacts/${APP_ID}/public/data/system_users/admin`).set({
                        name: user.name || "Nông Xuân Khánh",
                        role: "admin",
                        school: user.school || "THPT Ba Sơn",
                        lastActive: now
                    }, { merge: true });
                } else {
                    await db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`).update({
                        lastActive: now
                    }).catch(async () => {
                        // In case user doc doesn't exist yet
                        await db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`).set({
                            name: user.name || "Người dùng",
                            role: user.role || "student",
                            school: user.school || "THPT Ba Sơn",
                            lastActive: now
                        }, { merge: true });
                    });
                }
            } catch (err) {
                console.warn("Presence update error:", err);
            }
        };

        // Gửi tín hiệu online ngay khi load / focus
        sendPresenceHeartbeat();

        // Heartbeat gửi mỗi 15 giây nếu trang đang hiển thị
        const presenceInterval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                sendPresenceHeartbeat();
            }
        }, 15000);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                sendPresenceHeartbeat();
            }
        };

        window.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleVisibilityChange);

        return () => {
            clearInterval(presenceInterval);
            window.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', handleVisibilityChange);
        };
    }, [user?.uid]);

    // Real-time Direct Messages Unread Listener
    useEffect(() => {
        if (!user?.uid) return;

        let unsub: () => void;

        if (user.role === 'admin') {
            unsub = db.collection(`artifacts/${APP_ID}/public/data/direct_messages`)
                .where('readByAdmin', '==', false)
                .onSnapshot(snap => {
                    const unread = snap.docs.filter(d => d.data().senderId !== 'admin').length;
                    setUnreadMessagesCount(unread);
                }, () => setUnreadMessagesCount(0));
        } else {
            unsub = db.collection(`artifacts/${APP_ID}/public/data/direct_messages`)
                .where('receiverId', '==', user.uid)
                .where('readByUser', '==', false)
                .onSnapshot(snap => {
                    setUnreadMessagesCount(snap.docs.length);
                }, () => setUnreadMessagesCount(0));
        }

        return () => {
            if (unsub) unsub();
        };
    }, [user?.uid, user?.role]);

    // Logic Heartbeat: Theo dõi thời gian Online & Tự động reset theo tháng cho học sinh
    useEffect(() => {
        if (!user || user.role !== 'student') return;

        const heartbeatInterval = setInterval(async () => {
            if (document.visibilityState === 'visible') {
                const now = new Date();
                const currentMonthId = `${now.getFullYear()}-${now.getMonth() + 1}`;
                const userRef = db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`);
                
                // Kiểm tra xem đã sang tháng mới chưa để reset
                const userSnap = await userRef.get();
                const userData = userSnap.data();
                const lastResetMonth = userData?.lastResetMonth;

                if (lastResetMonth !== currentMonthId) {
                    // Reset cho tháng mới
                    await userRef.update({
                        onlineTimeMonth: 60,
                        lastResetMonth: currentMonthId,
                        lastActive: firebase.firestore.FieldValue.serverTimestamp()
                    });
                } else {
                    // Cập nhật thời gian online tích lũy (60 giây mỗi lần)
                    await userRef.update({
                        onlineTimeMonth: firebase.firestore.FieldValue.increment(60),
                        lastActive: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
            }
        }, 60000); // 1 phút 1 lần

        return () => clearInterval(heartbeatInterval);
    }, [user?.uid]);

    useEffect(() => {
        const unsubVips = db.collection(`artifacts/${APP_ID}/public/data/vip_packages`).onSnapshot(snap => {
            setVipPackages(snap.docs.map(d => ({id: d.id, ...d.data()} as VipPackage)));
        });
        const unsubUsers = db.collection(`artifacts/${APP_ID}/public/data/system_users`).onSnapshot((snap) => {
            const now = Date.now();
            // Đếm số người dùng có tín hiệu active trong vòng 90 giây gần nhất (chuẩn thời gian thực)
            const online = snap.docs.filter(doc => {
                const lastActive = doc.data().lastActive;
                if (!lastActive) return false;
                const millis = lastActive.seconds 
                    ? lastActive.seconds * 1000 
                    : (lastActive.toDate ? lastActive.toDate().getTime() : new Date(lastActive).getTime());
                return (now - millis) < 90 * 1000; 
            }).length;
            setOnlineCount(Math.max(1, online));
        });
        const unsubConfig = db.doc(`artifacts/${APP_ID}/public/data/system_config/global`).onSnapshot(snap => {
            if (snap.exists) {
                const data = snap.data();
                setConfigLinks({
                    thcsLink: data?.thcsLink || '',
                    primaryLink: data?.primaryLink || '',
                    createExamLink: data?.createExamLink || '',
                    learningRepoLink: data?.learningRepoLink || '',
                    smartRepoLink: data?.smartRepoLink || '',
                    elearningLink: data?.elearningLink || '',
                    conductLink: data?.conductLink || '',
                    guideLink: data?.guideLink || '',
                    zaloLink: data?.zaloLink || '',
                    smartExamLink: data?.smartExamLink || '',
                    edubankProLink: data?.edubankProLink || '',
                    quizAiLink: data?.quizAiLink || '',
                    liveTestLink: data?.liveTestLink || '',
                    marqueeText: data?.marqueeText || '',
                    marqueeSpeed: data?.marqueeSpeed || 'slow',
                    marqueeEnabled: data?.marqueeEnabled !== false,
                    autoRatingEnabled: data?.autoRatingEnabled !== false
                });
                setGuideLinksList(data?.guideLinksList || []);
                setSystemYear(data?.systemYear || '2025 - 2026');
            }
        });

        const unsubRatings = db.collection(`artifacts/${APP_ID}/public/data/ratings`)
            .orderBy('createdAt', 'desc')
            .onSnapshot(snap => {
                setAllRatings(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
            }, err => console.error(err));

        const unsubAnn = db.collection(`artifacts/${APP_ID}/public/data/announcements`)
            .orderBy('createdAt', 'desc')
            .onSnapshot(snap => {
                const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
                setAnnouncements(list);

                // Check if there are any new announcements
                if (list.length > 0) {
                    const lastRead = localStorage.getItem('mathai_last_read_announcement');
                    const latestId = list[0].id;
                    if (lastRead !== latestId) {
                        setHasNewAnnouncements(true);
                    } else {
                        setHasNewAnnouncements(false);
                    }
                } else {
                    setHasNewAnnouncements(false);
                }
            }, err => console.error(err));

        return () => {
            unsubVips();
            unsubUsers();
            unsubConfig();
            unsubRatings();
            unsubAnn();
        };
    }, []);

    // Tự động gửi đánh giá 5 sao tích cực cho tài khoản khi đăng nhập/đăng ký nếu chế độ Auto Rating bật
    useEffect(() => {
        if (!user || !user.uid) return;
        if (configLinks.autoRatingEnabled === false) return;

        const hasRated = allRatings.some(r => r.uid === user.uid || r.id === user.uid);
        if (!hasRated) {
            const comment = getPositiveCommentForUser(user.uid);
            const randomDate = getRandomRatingDate(user.uid);
            db.doc(`artifacts/${APP_ID}/public/data/ratings/${user.uid}`).set({
                uid: user.uid,
                name: user.name || 'Thành viên hệ thống',
                school: user.school || 'THPT Ba Sơn',
                rating: 5,
                comment: comment,
                isAuto: true,
                createdAt: firebase.firestore.Timestamp.fromDate(randomDate)
            }, { merge: true }).catch((err) => console.error("Auto rating error:", err));
        }
    }, [user, allRatings, configLinks.autoRatingEnabled]);

    useEffect(() => {
        if (showProfileModal && user) {
            setProfileName(user.name || '');
            setProfileSchool(user.school || 'THPT Ba Sơn');
            setProfilePhone(user.phone || '');
            setProfileAvatarUrl(user.avatarUrl || user.photoUrl || (user as any).avatar || '');
            setProfilePassword('');
            setShowProfilePassword(false);
        }
    }, [showProfileModal, user]);

    const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) {
            alert("Dung lượng ảnh đại diện quá lớn (tối đa 8MB)!");
            return;
        }
        const reader = new FileReader();
        reader.onload = (evt) => {
            const dataUrl = evt.target?.result as string;
            if (!dataUrl) return;

            const img = new Image();
            img.src = dataUrl;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_SIZE = 256;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_SIZE) {
                        height = Math.round((height * MAX_SIZE) / width);
                        width = MAX_SIZE;
                    }
                } else {
                    if (height > MAX_SIZE) {
                        width = Math.round((width * MAX_SIZE) / height);
                        height = MAX_SIZE;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(img, 0, 0, width, height);
                    const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
                    setProfileAvatarUrl(compressedDataUrl);
                } else {
                    setProfileAvatarUrl(dataUrl);
                }
            };
        };
        reader.readAsDataURL(file);
    };

    const handleUpdateProfile = async (newName: string, newSchool: string, newPhone: string, newPass: string) => {
        try {
            if (!user) return;
            
            if (!newName.trim()) {
                alert("Họ và tên hiển thị không được để trống!");
                return;
            }

            if (user.uid === 'admin') {
                const updatedAdmin = {
                    ...user,
                    name: newName,
                    school: newSchool || 'THPT Ba Sơn',
                    phone: newPhone,
                    avatarUrl: profileAvatarUrl,
                    photoUrl: profileAvatarUrl
                };
                setUser(updatedAdmin);
                localStorage.setItem('mathai_profile', JSON.stringify(updatedAdmin));
                alert("Cập nhật thông tin Admin thành công!");
                setShowProfileModal(false);
                return;
            }

            const savedUser = localStorage.getItem('mathai_user');
            if (!savedUser) {
                alert("Không tìm thấy thông tin đăng nhập trong phiên làm việc.");
                return;
            }
            
            const { u, p, sourceAppId, col } = JSON.parse(savedUser);
            const activeId = sourceAppId || APP_ID;
            const activeCol = col || 'system_accounts';

            const updates: any = {
                name: newName,
                school: newSchool || 'THPT Ba Sơn',
                phone: newPhone || '',
                avatarUrl: profileAvatarUrl,
                photoUrl: profileAvatarUrl
            };

            // 1. Update in system_users
            await db.doc(`artifacts/${activeId}/public/data/system_users/${u}`).update(updates);

            // 2. Update in system_accounts (or whichever collection they logged in from)
            const accountUpdates: any = { ...updates };
            if (newPass && newPass.trim() !== '') {
                accountUpdates.password = newPass;
            }
            await db.doc(`artifacts/${activeId}/public/data/${activeCol}/${u}`).update(accountUpdates);

            // 3. Update local state & localStorage
            const updatedProfile = {
                ...user,
                name: newName,
                school: newSchool || 'THPT Ba Sơn',
                phone: newPhone || '',
                avatarUrl: profileAvatarUrl,
                photoUrl: profileAvatarUrl
            };
            setUser(updatedProfile);
            localStorage.setItem('mathai_profile', JSON.stringify(updatedProfile));

            // 4. If password was updated, save new password in localStorage 'mathai_user'
            if (newPass && newPass.trim() !== '') {
                localStorage.setItem('mathai_user', JSON.stringify({
                    u,
                    p: newPass,
                    sourceAppId: activeId,
                    col: activeCol
                }));
            }

            alert("Cập nhật thông tin cá nhân thành công!");
            setShowProfileModal(false);
        } catch (err: any) {
            alert("Lỗi khi cập nhật thông tin: " + err.message);
        }
    };

    const handleLogout = () => {
        if (confirm("Xác nhận đăng xuất?")) {
            auth.signOut();
            localStorage.clear();
            setUser(null);
        }
    };

    const handleSubmitRating = async () => {
        if (!user) return;
        if (!userComment.trim()) {
            alert('Vui lòng nhập nội dung đánh giá!');
            return;
        }
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/ratings/${user.uid}`).set({
                uid: user.uid,
                name: user.name || 'Thành viên ẩn danh',
                school: user.school || 'THPT Ba Sơn',
                rating: userRating,
                comment: userComment.trim(),
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            
            setUserComment('');
            alert('Gửi đánh giá và bình luận thành công! Cảm ơn ý kiến của bạn.');
        } catch (err: any) {
            console.error(err);
            alert('Lỗi khi gửi đánh giá: ' + err.message);
        }
    };

    const handleDeleteRating = async (ratingId: string) => {
        if (!confirm('Bạn có muốn xóa đánh giá này không?')) return;
        try {
            await db.collection(`artifacts/${APP_ID}/public/data/ratings`).doc(ratingId).delete();
            alert('Xóa đánh giá thành công!');
        } catch (err: any) {
            console.error(err);
            alert('Lỗi khi xóa đánh giá: ' + err.message);
        }
    };

    const handleToggleAutoRating = async () => {
        const newValue = !configLinks.autoRatingEnabled;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/system_config/global`).set({
                autoRatingEnabled: newValue,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            setConfigLinks(prev => ({ ...prev, autoRatingEnabled: newValue }));
        } catch (err: any) {
            alert("Lỗi khi cập nhật cấu hình tự động đánh giá: " + err.message);
        }
    };

    const handleBatchAutoRateAllMembers = async () => {
        if (!user || user.role !== 'admin') return;
        setIsGeneratingAutoRatings(true);
        try {
            const aids = Array.from(new Set([APP_ID, ...LEGACY_APP_IDS]));
            const collectionsToScan = ['system_users', ...ACCOUNT_COLLECTIONS];
            const userMap = new Map<string, { uid: string; name?: string; school?: string }>();

            for (const aid of aids) {
                for (const col of collectionsToScan) {
                    try {
                        const snap = await db.collection(`artifacts/${aid}/public/data/${col}`).get();
                        snap.docs.forEach(doc => {
                            const data = doc.data();
                            const uid = doc.id;
                            if (uid && !userMap.has(uid) && uid !== 'admin_placeholder' && uid !== 'admin') {
                                userMap.set(uid, {
                                    uid,
                                    name: data.name || data.displayName || data.username || 'Thành viên hệ thống',
                                    school: (!data.school || data.school === 'Hệ thống') ? 'THPT Ba Sơn' : data.school
                                });
                            }
                        });
                    } catch (e) {
                        console.warn(`Failed scanning ${aid}/${col} for ratings`, e);
                    }
                }
            }

            const memberList = Array.from(userMap.values());
            let createdCount = 0;

            for (let i = 0; i < memberList.length; i++) {
                const m = memberList[i];
                const existingRating = allRatings.find(r => r.uid === m.uid || r.id === m.uid);
                const randomDate = getRandomRatingDate(m.uid + "_" + i);
                if (!existingRating) {
                    const comment = POSITIVE_COMMENTS_POOL[i % POSITIVE_COMMENTS_POOL.length];
                    await db.doc(`artifacts/${APP_ID}/public/data/ratings/${m.uid}`).set({
                        uid: m.uid,
                        name: m.name || 'Thành viên hệ thống',
                        school: m.school || 'THPT Ba Sơn',
                        rating: 5,
                        comment: comment,
                        isAuto: true,
                        createdAt: firebase.firestore.Timestamp.fromDate(randomDate)
                    }, { merge: true });
                    createdCount++;
                } else if (existingRating.isAuto) {
                    // Cập nhật lại thời gian rải rác từ tháng 10/2025 đến nay cho các đánh giá tự động đã có
                    await db.doc(`artifacts/${APP_ID}/public/data/ratings/${m.uid}`).update({
                        createdAt: firebase.firestore.Timestamp.fromDate(randomDate)
                    }).catch(() => {});
                }
            }

            alert(`Đã rà soát tất cả các ứng dụng liên kết và tìm thấy ${memberList.length} thành viên! Đã tự động tạo thêm ${createdCount} đánh giá 5 sao tích cực.`);
        } catch (err: any) {
            console.error(err);
            alert("Có lỗi khi tạo đánh giá tự động: " + err.message);
        } finally {
            setIsGeneratingAutoRatings(false);
        }
    };

    const handleDeleteAllRatings = async () => {
        if (!confirm("Bạn có chắc chắn muốn XÓA TẤT CẢ đánh giá sao trên hệ thống?")) return;
        try {
            const snap = await db.collection(`artifacts/${APP_ID}/public/data/ratings`).get();
            const batch = db.batch();
            snap.docs.forEach(d => batch.delete(d.ref));
            await batch.commit();
            alert("Đã xóa toàn bộ đánh giá sao thành công!");
        } catch (err: any) {
            alert("Lỗi khi xóa đánh giá: " + err.message);
        }
    };

    const handleSaveGuides = async (updatedList: { title: string, url: string }[]) => {
        setIsSavingGuides(true);
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/system_config/global`).set({
                guideLinksList: updatedList,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            alert("Đã cập nhật danh sách bài hướng dẫn thành công!");
        } catch (err: any) {
            alert("Lỗi khi cập nhật hướng dẫn: " + err.message);
        } finally {
            setIsSavingGuides(false);
        }
    };

    const handleSaveZaloLink = async (newUrl: string) => {
        setIsSavingZalo(true);
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/system_config/global`).set({
                zaloLink: newUrl.trim(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            setConfigLinks(prev => ({ ...prev, zaloLink: newUrl.trim() }));
            alert("Đã cập nhật link Nhóm Zalo thành công!");
        } catch (err: any) {
            alert("Lỗi khi cập nhật link Nhóm Zalo: " + err.message);
        } finally {
            setIsSavingZalo(false);
        }
    };

    const handleAddVipPackage = async () => {
        if (!newVipName.trim()) {
            alert("Vui lòng nhập tên gói cước!");
            return;
        }
        if (newVipPrice < 0) {
            alert("Giá tiền không hợp lệ!");
            return;
        }
        try {
            const newPkgRef = db.collection(`artifacts/${APP_ID}/public/data/vip_packages`).doc();
            const newPkg = {
                id: newPkgRef.id,
                name: newVipName.trim(),
                price: Number(newVipPrice),
                durationDays: Number(newVipDurationDays),
                assignmentQuota: Number(newVipAssignmentQuota),
                classQuota: Number(newVipClassQuota),
                attemptQuota: Number(newVipAttemptQuota),
                copyQuota: 999,
                appQuota: 999,
                downloadQuota: 999,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            await newPkgRef.set(newPkg);
            alert("Thêm gói cước mới thành công!");
            setShowAddVipPackageForm(false);
            // Reset fields
            setNewVipName('');
            setNewVipPrice(0);
            setNewVipDurationDays(30);
            setNewVipAssignmentQuota(10);
            setNewVipClassQuota(5);
            setNewVipAttemptQuota(50);
        } catch (err: any) {
            alert("Lỗi khi thêm gói cước: " + err.message);
        }
    };

    const handleDeleteVipPackage = async (pkgId: string) => {
        if (!confirm("Bạn có chắc chắn muốn xóa gói cước này không?")) return;
        try {
            await db.collection(`artifacts/${APP_ID}/public/data/vip_packages`).doc(pkgId).delete();
            alert("Đã xóa gói cước thành công!");
        } catch (err: any) {
            alert("Lỗi khi xóa gói cước: " + err.message);
        }
    };

    const renderUserTierBadge = (profile: UserProfile | null) => {
        if (!profile) return null;
        if (profile.role === 'admin') {
            return (
                <span className="text-[10px] font-black bg-purple-500 text-white px-2 py-0.5 rounded-md uppercase tracking-wider">
                    Admin
                </span>
            );
        }

        const isVip = profile.tier !== 'free';
        let daysLeft = 0;
        if (isVip && profile.subscriptionEnd) {
            const endTime = profile.subscriptionEnd.seconds 
                ? profile.subscriptionEnd.seconds * 1000 
                : new Date(profile.subscriptionEnd).getTime();
            const diffMs = endTime - Date.now();
            if (diffMs > 0) {
                daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
            }
        }

        if (isVip && (!profile.subscriptionEnd || daysLeft > 0)) {
            return (
                <span className="text-[10px] font-black bg-amber-500 text-slate-950 px-2 py-0.5 rounded-md uppercase tracking-wider flex items-center gap-1">
                    Pro {profile.subscriptionEnd ? `(${daysLeft} ngày)` : '(Vô hạn)'}
                </span>
            );
        }

        return (
            <span className="text-[10px] font-bold bg-slate-700 text-slate-300 px-2 py-0.5 rounded-md uppercase tracking-wider">
                Free
            </span>
        );
    };

    const handleRedirect = (targetUrl: string) => {
        if (!targetUrl || !user) return;
        const separator = targetUrl.includes('?') ? '&' : '?';
        const ssoUrl = `${targetUrl}${separator}auth=v2&user=${encodeURIComponent(user.name)}&role=${user.role}`;
        window.open(ssoUrl, '_blank');
    };

    const handleNavClick = (id: string) => {
        if (id === 'create_exam') {
            if (configLinks.createExamLink) handleRedirect(configLinks.createExamLink);
            else alert("Chức năng Tạo đề chưa được cấu hình liên kết!");
            return;
        }
        if (id === 'elearning') {
            if (configLinks.elearningLink) handleRedirect(configLinks.elearningLink);
            else alert("Mục Elearning chưa được cấu hình liên kết!");
            return;
        }
        if (id === 'conduct') {
            if (configLinks.conductLink) handleRedirect(configLinks.conductLink);
            else alert("Mục Nề Nếp chưa được cấu hình liên kết!");
            return;
        }
        if (id === 'thcs') {
            if (configLinks.thcsLink) handleRedirect(configLinks.thcsLink);
            else alert("Hệ thống THCS chưa được cấu hình liên kết!");
            return;
        }
        if (id === 'primary') {
            if (configLinks.primaryLink) handleRedirect(configLinks.primaryLink);
            else alert("Hệ thống Tiểu học chưa được cấu hình liên kết!");
            return;
        }
        setView(id);
    };

    if (loading && !user) return (
        <div className="h-screen flex flex-col items-center justify-center bg-slate-900 text-slate-400">
            <div className="w-10 h-10 border-4 border-slate-700 border-t-blue-500 rounded-full animate-spin"></div>
            <div className="mt-4 text-[12px] font-bold tracking-widest opacity-50">School AI Loading...</div>
        </div>
    );
    
    if (!user) return <AuthPage onLogin={(u) => { setUser(u); setLoading(false); }} />;

    const navItems = [
        { id: 'resources', label: 'Học liệu', icon: BookOpen },
        { id: 'learning_repo', label: 'Học liệu số', icon: FolderOpen },
        ...(user?.role === 'student' && user?.tier === 'student_vip' ? [{ id: 'assignments', label: 'Làm bài', icon: ClipboardList }] : []),
        { id: 'mock_test', label: 'Thi thử', icon: ClipboardList },
        { id: 'public_chat', label: 'Phòng Chát', icon: MessageCircle },
        ...(user?.role !== 'student' ? [{ id: 'games', label: 'Game & app', icon: AppWindow }] : []),
        ...(user?.role !== 'student' ? [{ id: 'smart_repo', label: 'Kho Smart', icon: Brain }] : []),
        ...(user?.role !== 'student' ? [{ id: 'elearning', label: 'Elearning', icon: MonitorPlay }] : []),
        { id: 'conduct', label: 'Nề Nếp', icon: ShieldCheck },
        ...(user?.role !== 'student' ? [{ id: 'documents', label: 'Tài liệu', icon: FileText }] : []),
        { id: 'classes', label: 'Lớp học', icon: Users },
        { id: 'live', label: 'Lớp Live', icon: Video },
        ...(user?.role === 'admin' ? [{ id: 'admin', label: 'Cấu hình', icon: Settings }] : []),
    ];

    return (
        <div className="flex flex-col h-screen bg-slate-50 font-sans overflow-hidden">
            <header className="bg-slate-900 text-white shrink-0 z-[100] border-b border-white/5 shadow-xl w-full">
                {/* Desktop Top Row Header */}
                <div className="hidden lg:flex w-full px-8 md:px-12 lg:px-16 py-2.5 justify-start items-center gap-4 md:gap-8">
                    <div className="flex items-center gap-3 shrink-0">
                        <div className="bg-blue-600 p-1.5 rounded-xl shadow-lg shadow-blue-500/20">
                            <BookOpen size={20} className="text-white"/>
                        </div>
                        <div className="flex flex-col">
                            <h1 className="text-[18px] font-black text-white leading-none">School Ai</h1>
                            <div className="flex items-center gap-2 mt-1">
                                <div className="flex items-center gap-1.5 px-2 py-0 bg-green-500/10 rounded-full border border-green-500/20">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                                    <span className="text-[10px] font-bold text-green-500">{onlineCount} Online</span>
                                </div>
                                <span className="text-[12px] font-bold text-slate-400 ml-1">{user.name}</span>
                                <div className="ml-1 shrink-0">{renderUserTierBadge(user)}</div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-1 items-center gap-2 overflow-x-auto no-scrollbar py-0.5 justify-start ml-2 lg:ml-10">
                        {/* Nâng cấp Button */}
                        <button onClick={() => setShowUpgradeModal(true)} className="bg-gradient-to-r from-amber-400 to-amber-600 text-slate-900 px-5 py-2 rounded-xl font-extrabold text-[14px] shadow-lg shadow-amber-500/20 hover:scale-105 transition-all h-10 cursor-pointer shrink-0">
                            Nâng cấp
                        </button>

                        {/* Tin nhắn Button */}
                        <button
                            onClick={() => setShowMessagesModal(true)}
                            className="bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 hover:text-blue-300 border border-blue-500/30 rounded-xl px-4 h-10 transition-all flex items-center gap-1.5 justify-center shrink-0 relative cursor-pointer shadow-[0_0_12px_rgba(59,130,246,0.2)] group font-extrabold text-[14px]"
                            title="Hòm thư tin nhắn trực tiếp với Admin"
                        >
                            <MessageSquare size={16} className="text-blue-400 group-hover:text-blue-300 transition-colors" />
                            <span className="leading-none">Tin nhắn</span>
                            {unreadMessagesCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-black shadow-lg border-2 border-slate-900 animate-bounce">
                                    {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                                </span>
                            )}
                        </button>

                        {/* Hướng dẫn Button */}
                        <button
                            onClick={() => {
                                setEditableGuides([...guideLinksList]);
                                setShowGuideModal(true);
                            }}
                            className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 rounded-xl px-4 h-10 transition-all flex items-center gap-1.5 justify-center shrink-0 relative cursor-pointer shadow-[0_0_12px_rgba(16,185,129,0.15)] group font-extrabold text-[14px]"
                            title="Hướng dẫn sử dụng"
                        >
                            <HelpCircle size={16} className="text-emerald-400 group-hover:text-emerald-300 transition-colors animate-pulse" />
                            <span className="leading-none">Hướng dẫn</span>
                        </button>

                        {/* Nhóm Zalo Button */}
                        {user && user.role === 'admin' ? (
                            <button
                                onClick={() => {
                                    setTempZaloLink(configLinks.zaloLink || '');
                                    setShowZaloModal(true);
                                }}
                                className="bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 hover:text-sky-300 border border-sky-500/30 rounded-xl px-4 h-10 transition-all flex items-center gap-1.5 justify-center shrink-0 relative cursor-pointer shadow-[0_0_12px_rgba(14,165,233,0.15)] group font-extrabold text-[14px]"
                                title="Cấu hình liên kết Nhóm Zalo"
                            >
                                <FolderOpen size={16} className="text-sky-400 group-hover:text-sky-300 transition-colors" />
                                <span className="leading-none">Nhóm zalo ⚙️</span>
                            </button>
                        ) : (
                            <a
                                href={configLinks.zaloLink || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => {
                                    if (!configLinks.zaloLink) {
                                        e.preventDefault();
                                        alert("Liên kết Nhóm Zalo chưa được cấu hình bởi Quản trị viên!");
                                    }
                                }}
                                className="bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 hover:text-sky-300 border border-sky-500/30 rounded-xl px-4 h-10 transition-all flex items-center gap-1.5 justify-center shrink-0 relative cursor-pointer shadow-[0_0_12px_rgba(14,165,233,0.15)] group font-extrabold text-[14px]"
                                title="Tham gia Nhóm Zalo"
                            >
                                <FolderOpen size={16} className="text-sky-400 group-hover:text-sky-300 transition-colors" />
                                <span className="leading-none">Nhóm zalo</span>
                            </a>
                        )}

                        {/* 1. Đánh giá sao */}
                        <button
                            onClick={() => setShowRatingModal(true)}
                            className="bg-slate-800/50 hover:bg-slate-800/80 text-amber-400 hover:text-amber-300 border border-white/5 rounded-2xl w-11 h-11 transition-all flex items-center justify-center shrink-0 relative cursor-pointer shadow-inner group"
                            title="Đánh giá & Bình luận"
                        >
                            <Star size={18} className="text-amber-400 fill-amber-400 group-hover:text-amber-300 transition-colors" />
                        </button>

                        {/* 2. Chuông thông báo */}
                        <button
                            onClick={() => {
                                setShowNotificationModal(true);
                                setHasNewAnnouncements(false);
                                if (announcements.length > 0) {
                                    localStorage.setItem('mathai_last_read_announcement', announcements[0].id);
                                }
                            }}
                            className="bg-slate-800/50 hover:bg-slate-800/80 text-red-500 hover:text-red-400 border border-red-500/40 rounded-2xl w-11 h-11 transition-all flex items-center justify-center shrink-0 relative cursor-pointer shadow-inner group"
                            title="Thông báo quan trọng"
                        >
                            <Bell size={18} className="text-red-500 group-hover:text-red-400 transition-colors" />
                            {hasNewAnnouncements && (
                                <span className="absolute top-2.5 right-2.5 flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                                </span>
                            )}
                        </button>

                        {/* 3. Số xu */}
                        <div className="flex items-center gap-2 bg-slate-800/60 px-4 py-2 rounded-2xl border border-white/5 shrink-0 h-10 shadow-sm">
                            <Star size={15} className="text-amber-400 fill-amber-400" />
                            <div className="text-amber-400 text-[13px] font-bold">
                                {(user.balance || 0).toLocaleString()} xu
                            </div>
                        </div>

                        {/* 4. Smart Exam */}
                        {user?.role !== 'student' && (
                            <button
                                onClick={() => {
                                    if (configLinks.smartExamLink) {
                                        handleRedirect(configLinks.smartExamLink);
                                    } else {
                                        alert("Mục Smart Exam chưa được cấu hình liên kết!");
                                    }
                                }}
                                className="bg-slate-800 hover:bg-slate-700 hover:border-emerald-500/50 text-emerald-400 hover:text-emerald-300 px-4 py-2 rounded-xl font-extrabold text-[14px] border border-white/10 transition-all flex items-center gap-1.5 cursor-pointer h-10 shrink-0 shadow-lg shadow-emerald-500/10"
                                title="Smart Exam"
                            >
                                <GraduationCap size={16} className="text-emerald-400 fill-emerald-400/10 animate-bounce" />
                                Smart Exam
                            </button>
                        )}

                        {/* 5. Edubank Pro */}
                        <button
                            onClick={() => {
                                if (configLinks.edubankProLink) {
                                    handleRedirect(configLinks.edubankProLink);
                                } else {
                                    alert("Mục Edubank Pro chưa được cấu hình liên kết!");
                                }
                            }}
                            className="bg-slate-800 hover:bg-slate-700 hover:border-blue-500/50 text-blue-400 hover:text-blue-300 px-4 py-2 rounded-xl font-bold text-[14px] border border-white/10 transition-all flex items-center gap-1.5 cursor-pointer h-10 shrink-0 shadow-md"
							title="Edubank Pro"
                        >
                            <Landmark size={16} className="text-blue-400 fill-blue-400/10" />
                            Edubank Pro
                        </button>

                        {/* 6. Quiz AI */}
                        {user?.role !== 'student' && (
                            <button
                                onClick={() => {
                                    if (configLinks.quizAiLink) {
                                        handleRedirect(configLinks.quizAiLink);
                                    } else {
                                        alert("Mục Quiz AI chưa được cấu hình liên kết!");
                                    }
                                }}
                                className="bg-slate-800 hover:bg-slate-700 hover:border-indigo-500/50 text-indigo-400 hover:text-indigo-300 px-4 py-2 rounded-xl font-bold text-[14px] border border-white/10 transition-all flex items-center gap-1.5 cursor-pointer h-10 shrink-0 shadow-md"
                                title="Quiz AI"
                            >
                                <Brain size={16} className="text-indigo-400 fill-indigo-400/10" />
                                Quiz AI
                            </button>
                        )}

                        {/* 7. Kiểm tra Live */}
                        {user?.role !== 'student' && (
                            <button
                                onClick={() => {
                                    if (configLinks.liveTestLink) {
                                        handleRedirect(configLinks.liveTestLink);
                                    } else {
                                        alert("Mục Kiểm tra Live chưa được cấu hình liên kết!");
                                    }
                                }}
                                className="bg-slate-800 hover:bg-slate-700 hover:border-rose-500/50 text-rose-400 hover:text-rose-300 px-4 py-2 rounded-xl font-bold text-[14px] border border-white/10 transition-all flex items-center gap-1.5 cursor-pointer h-10 shrink-0 shadow-md"
                                title="Kiểm tra Live"
                            >
                                <Video size={16} className="text-rose-400 fill-rose-400/10" />
                                Kiểm tra Live
                            </button>
                        )}

                        {/* 8. Cá nhân */}
                        <button onClick={() => setShowProfileModal(true)} className="bg-slate-800 hover:bg-slate-700 hover:border-white/20 text-white px-3 py-1.5 rounded-xl font-bold text-[14px] border border-white/10 transition-all flex items-center gap-2 h-10 shrink-0 cursor-pointer shadow-sm">
                            {user?.avatarUrl || user?.photoUrl ? (
                                <img src={user.avatarUrl || user.photoUrl} alt="Avatar" className="w-6 h-6 rounded-full object-cover border border-blue-400 shrink-0" />
                            ) : (
                                <Users size={16} className="text-blue-400" />
                            )}
                            Cá nhân
                        </button>

                        <button onClick={() => setShowDepositModal(true)} className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-xl font-bold text-[14px] border border-white/10 transition-all flex items-center gap-1.5 h-10 cursor-pointer shrink-0">
                            <PlusCircle size={16} className="text-emerald-400" />
                            Nạp xu
                        </button>

                        <button onClick={handleLogout} className="p-2 text-slate-500 hover:text-rose-400 transition-colors bg-slate-800/40 rounded-xl border border-white/5">
                            <LogOut size={18}/>
                        </button>
                    </div>
                </div>

                {/* Desktop Tabs Navigation Row */}
                <nav className="hidden lg:flex w-full px-8 md:px-12 lg:px-16 items-center gap-1 overflow-x-auto pb-2 bg-black/20 no-scrollbar">
                    {/* Invisible spacer matching logo layout exactly */}
                    <div className="flex items-center gap-3 shrink-0 invisible pointer-events-none select-none">
                        <div className="bg-blue-600 p-1.5 rounded-xl">
                            <BookOpen size={20} />
                        </div>
                        <div className="flex flex-col">
                            <h1 className="text-[18px] leading-none">School Ai</h1>
                        </div>
                    </div>
                    {/* Shift tabs to the left slightly */}
                    <div className="shrink-0 w-4 lg:w-16"></div>

                    {navItems.map(item => (
                        <button 
                            key={item.id} 
                            onClick={() => handleNavClick(item.id)} 
                            className={`flex items-center gap-2 px-5 py-3 text-[14px] font-bold transition-all whitespace-nowrap border-b-2 ${view === item.id ? 'text-blue-400 border-blue-500 bg-white/5' : 'text-slate-500 border-transparent hover:text-slate-300'}`}
                        >
                            <item.icon size={16}/> {item.label}
                            {['elearning', 'conduct'].includes(item.id) && <ExternalIcon size={10} className="opacity-50" />}
                        </button>
                    ))}

                    <button 
                        onClick={handleLogout} 
                        className="flex items-center gap-2 px-5 py-3 text-[14px] font-bold transition-all whitespace-nowrap border-b-2 text-rose-500 border-transparent hover:text-rose-400 hover:bg-rose-500/5 cursor-pointer"
                        title="Đăng xuất khỏi hệ thống"
                    >
                        <LogOut size={16}/> Đăng xuất
                    </button>
                </nav>

                {/* Mobile Header Row */}
                <div className="lg:hidden flex w-full justify-between items-center px-5 py-3.5 bg-[#0b111e] border-b border-white/5 shadow-md shrink-0">
                    {/* Left Side: Online Status & Name */}
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 border border-green-500/20 rounded-full shrink-0">
                            <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                            <span className="text-[10px] font-black text-green-500 leading-none">{onlineCount} Online</span>
                        </div>
                        <span className="text-[13px] font-black text-slate-200 truncate max-w-[120px] md:max-w-[180px]">{user.name}</span>
                    </div>

                    {/* Right Side: Quick Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                        {/* Messages Button */}
                        <button
                            onClick={() => setShowMessagesModal(true)}
                            className="w-10 h-10 flex items-center justify-center bg-[#131b2e] hover:bg-[#1a253e] text-blue-400 hover:text-blue-300 border border-[#1e293b]/50 rounded-xl transition-all cursor-pointer shadow-sm active:scale-95 relative"
                            title="Tin nhắn"
                        >
                            <MessageSquare size={16} />
                            {unreadMessagesCount > 0 && (
                                <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
                                </span>
                            )}
                        </button>

                        {/* Star Button */}
                        <button
                            onClick={() => {
                                setShowRatingModal(true);
                            }}
                            className="w-10 h-10 flex items-center justify-center bg-[#131b2e] hover:bg-[#1a253e] text-amber-400 hover:text-amber-300 border border-[#1e293b]/50 rounded-xl transition-all cursor-pointer shadow-sm active:scale-95"
                            title="Đánh giá"
                        >
                            <Star size={16} className="text-amber-400 fill-amber-400" />
                        </button>

                        {/* Bell Button */}
                        <button
                            onClick={() => {
                                setShowNotificationModal(true);
                                setHasNewAnnouncements(false);
                                if (announcements.length > 0) {
                                    localStorage.setItem('mathai_last_read_announcement', announcements[0].id);
                                }
                            }}
                            className={`w-10 h-10 flex items-center justify-center bg-[#131b2e] hover:bg-[#1a253e] border border-[#1e293b]/50 rounded-xl transition-all cursor-pointer shadow-sm active:scale-95 relative ${
                                hasNewAnnouncements ? 'text-rose-400 animate-pulse' : 'text-slate-300'
                            }`}
                            title="Thông báo"
                        >
                            <Bell size={16} />
                            {hasNewAnnouncements && (
                                <span className="absolute top-2.5 right-2.5 flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                                </span>
                            )}
                        </button>

                        {/* Hamburger Menu Button */}
                        <button
                            onClick={() => setShowMobileMenu(true)}
                            className="w-10 h-10 flex items-center justify-center bg-[#131b2e] hover:bg-[#1a253e] text-slate-300 hover:text-white border border-[#1e293b]/50 rounded-xl transition-all cursor-pointer shadow-sm active:scale-95"
                            title="Mở menu"
                        >
                            <Menu size={18} />
                        </button>
                    </div>
                </div>
            </header>

            {/* Mobile Drawer Navigation Overlay & Panel */}
            <AnimatePresence>
                {showMobileMenu && (
                    <div className="fixed inset-0 z-[200] lg:hidden">
                        {/* Dark Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowMobileMenu(false)}
                            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
                        />

                        {/* Full Screen Menu Panel */}
                        <motion.div
                            initial={{ y: '100%', opacity: 0.95 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: '100%', opacity: 0.95 }}
                            transition={{ type: 'spring', damping: 30, stiffness: 240 }}
                            className="absolute inset-0 w-full h-full bg-[#0b111e] shadow-2xl flex flex-col justify-between text-white overflow-hidden"
                        >
                            {/* Drawer Header */}
                            <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#0c1322]">
                                <div className="flex items-center gap-3">
                                    <div className="bg-[#2563eb] p-2.5 rounded-2xl shadow-lg shadow-blue-500/20">
                                        <BookOpen size={20} className="text-white" />
                                    </div>
                                    <span className="text-[18px] font-black text-white uppercase tracking-wider">Hệ thống Học tập</span>
                                </div>
                                <button
                                    onClick={() => setShowMobileMenu(false)}
                                    className="w-11 h-11 flex items-center justify-center bg-[#131b2e] hover:bg-[#1a253e] text-slate-300 hover:text-white border border-[#1e293b]/80 rounded-2xl transition-all cursor-pointer active:scale-90"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Drawer Content */}
                            <div className="flex-1 overflow-y-auto px-4 py-6 space-y-7 no-scrollbar bg-[#0c1221]">
                                {/* NHOM 1: THONG TIN CA NHAN & TIEN ICH */}
                                <div className="space-y-5">
                                    {/* Each item on its own row: SO DU and TAI KHOAN stacked */}
                                    <div className="space-y-3.5">
                                        {/* Card 1: So du */}
                                        <div className="w-full flex items-center justify-between px-6 py-5 rounded-[24px] bg-[#161f37] border border-white/5 transition-all hover:border-blue-500/20">
                                            <div className="flex items-center gap-3.5">
                                                <div className="bg-yellow-500/10 p-2 rounded-xl">
                                                    <Star size={19} className="text-yellow-400 fill-yellow-400" />
                                                </div>
                                                <div className="text-left">
                                                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none mb-1">Số dư tài khoản</div>
                                                    <div className="text-[15px] font-black text-amber-400 font-mono">{(user?.balance || 0).toLocaleString()} xu</div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Card 2: Tai khoan */}
                                        <div className="w-full flex items-center justify-between px-6 py-5 rounded-[24px] bg-[#161f37] border border-white/5 transition-all hover:border-blue-500/20">
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="bg-blue-500/10 p-2 rounded-xl">
                                                    <Users size={19} className="text-blue-400" />
                                                </div>
                                                <div className="text-left min-w-0">
                                                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none mb-1">Tài khoản</div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[15px] font-black text-white">
                                                            {user?.name}
                                                        </span>
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-blue-500/10 text-[#3b82f6] text-[9px] font-black uppercase tracking-wider border border-blue-500/20 shrink-0">
                                                            {user?.tier === 'student_vip' ? 'VIP' : 'FREE'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Utilities 2-column Grid */}
                                    <div className="grid grid-cols-2 gap-4 pt-1">
                                        {/* 1. Cá nhân */}
                                        <button
                                            onClick={() => {
                                                setShowProfileModal(true);
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                        >
                                            <div className="bg-blue-500/10 p-2 rounded-xl border border-blue-500/25">
                                                <Users size={20} className="text-[#3b82f6]" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Cá nhân</span>
                                        </button>

                                        {/* 2. Nhóm Zalo */}
                                        {user.role === 'admin' ? (
                                            <button
                                                onClick={() => {
                                                    setTempZaloLink(configLinks.zaloLink || '');
                                                    setShowZaloModal(true);
                                                    setShowMobileMenu(false);
                                                }}
                                                className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                            >
                                                <div className="bg-[#0068FF]/10 p-2 rounded-xl border border-[#0068FF]/25">
                                                    <MessageCircle size={20} className="text-[#0068FF]" />
                                                </div>
                                                <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Nhóm Zalo</span>
                                            </button>
                                        ) : (
                                            <a
                                                href={configLinks.zaloLink || '#'}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={(e) => {
                                                    if (!configLinks.zaloLink) {
                                                        e.preventDefault();
                                                        alert("Liên kết Nhóm Zalo chưa được cấu hình bởi Quản trị viên!");
                                                    } else {
                                                        setShowMobileMenu(false);
                                                    }
                                                }}
                                                className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                            >
                                                <div className="bg-[#0068FF]/10 p-2 rounded-xl border border-[#0068FF]/25">
                                                    <MessageCircle size={20} className="text-[#0068FF]" />
                                                </div>
                                                <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Nhóm Zalo</span>
                                            </a>
                                        )}

                                        {/* 3. Nạp xu */}
                                        <button
                                            onClick={() => {
                                                setShowDepositModal(true);
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                        >
                                            <div className="bg-yellow-500/10 p-2 rounded-xl border border-yellow-500/25">
                                                <Star size={20} className="text-yellow-400 fill-yellow-400/20" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Nạp xu</span>
                                        </button>

                                        {/* 4. Nâng cấp */}
                                        <button
                                            onClick={() => {
                                                setShowUpgradeModal(true);
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                        >
                                            <div className="bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/25">
                                                <GraduationCap size={20} className="text-emerald-400" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Nâng cấp</span>
                                        </button>

                                        {/* Phòng Chát */}
                                        <button
                                            onClick={() => {
                                                setView('public_chat');
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                        >
                                            <div className="bg-indigo-500/10 p-2 rounded-xl border border-indigo-500/25">
                                                <MessageCircle size={20} className="text-indigo-400" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Phòng Chát</span>
                                        </button>

                                        {/* 5. Tin nhắn */}
                                        <button
                                            onClick={() => {
                                                setShowMessagesModal(true);
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px] relative"
                                        >
                                            <div className="bg-blue-500/10 p-2 rounded-xl border border-blue-500/25">
                                                <MessageSquare size={20} className="text-blue-400" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Tin nhắn</span>
                                            {unreadMessagesCount > 0 && (
                                                <span className="absolute top-3 right-3 bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-md animate-bounce">
                                                    {unreadMessagesCount}
                                                </span>
                                            )}
                                        </button>


                                        {/* 5. Thông báo */}
                                        <button
                                            onClick={() => {
                                                setShowNotificationModal(true);
                                                setHasNewAnnouncements(false);
                                                if (announcements.length > 0) {
                                                    localStorage.setItem('mathai_last_read_announcement', announcements[0].id);
                                                }
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px] relative"
                                        >
                                            <div className="bg-amber-500/10 p-2 rounded-xl border border-amber-500/25">
                                                <Bell size={20} className="text-amber-400" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Thông báo</span>
                                            {hasNewAnnouncements && (
                                                <span className="absolute top-3.5 right-3.5 flex h-2 w-2">
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                                                </span>
                                            )}
                                        </button>

                                        {/* 6. Hướng dẫn */}
                                        <button
                                            onClick={() => {
                                                setEditableGuides([...guideLinksList]);
                                                setShowGuideModal(true);
                                                setShowMobileMenu(false);
                                            }}
                                            className="bg-[#161f37] border border-white/5 rounded-[24px] p-5 flex flex-col items-center justify-center gap-2.5 hover:bg-[#1e294a] hover:border-blue-500/20 active:scale-95 transition-all text-center cursor-pointer min-h-[105px]"
                                        >
                                            <div className="bg-indigo-500/10 p-2 rounded-xl border border-indigo-500/25">
                                                <HelpCircle size={20} className="text-indigo-400" />
                                            </div>
                                            <span className="text-[12px] font-black text-slate-200 tracking-tight leading-none mt-1">Hướng dẫn</span>
                                        </button>
                                    </div>
                                </div>

                                {/* NHÓM 2: CHUYÊN MỤC */}
                                <div className="space-y-4 pt-2">
                                    <div className="text-[11px] font-black uppercase tracking-widest text-slate-500 px-2">
                                        Chuyên mục học tập
                                    </div>
                                    <div className="space-y-3.5">
                                        {/* Smart Exam custom link row */}
                                        {user?.role !== 'student' && (
                                            <button
                                                onClick={() => {
                                                    setShowMobileMenu(false);
                                                    if (configLinks.smartExamLink) handleRedirect(configLinks.smartExamLink);
                                                    else alert("Mục Smart Exam chưa được cấu hình!");
                                                }}
                                                className="w-full flex items-center justify-between px-6 py-5 rounded-[24px] text-[15px] font-black text-slate-200 bg-[#161f37] border border-white/5 hover:text-white hover:bg-[#1e294a] hover:border-blue-500/20 transition-all text-left group shadow-sm cursor-pointer"
                                            >
                                                <div className="flex items-center gap-3.5">
                                                    <div className="bg-emerald-500/10 p-2 rounded-xl">
                                                        <GraduationCap size={19} className="text-emerald-400 group-hover:scale-110 transition-transform" />
                                                    </div>
                                                    <span>Smart Exam</span>
                                                </div>
                                                <ExternalIcon size={14} className="opacity-40 group-hover:opacity-80 transition-opacity" />
                                            </button>
                                        )}

                                        {/* Edubank Pro custom link row */}
                                        <button
                                            onClick={() => {
                                                setShowMobileMenu(false);
                                                if (configLinks.edubankProLink) handleRedirect(configLinks.edubankProLink);
                                                else alert("Mục Edubank Pro chưa được cấu hình!");
                                            }}
                                            className="w-full flex items-center justify-between px-6 py-5 rounded-[24px] text-[15px] font-black text-slate-200 bg-[#161f37] border border-white/5 hover:text-white hover:bg-[#1e294a] hover:border-blue-500/20 transition-all text-left group shadow-sm cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3.5">
                                                <div className="bg-blue-500/10 p-2 rounded-xl">
                                                    <Landmark size={19} className="text-blue-400 group-hover:scale-110 transition-transform" />
                                                </div>
                                                <span>Edubank Pro</span>
                                            </div>
                                            <ExternalIcon size={14} className="opacity-40 group-hover:opacity-80 transition-opacity" />
                                        </button>

                                        {/* Quiz AI custom link row */}
                                        {user?.role !== 'student' && (
                                            <button
                                                onClick={() => {
                                                    setShowMobileMenu(false);
                                                    if (configLinks.quizAiLink) handleRedirect(configLinks.quizAiLink);
                                                    else alert("Mục Quiz AI chưa được cấu hình!");
                                                }}
                                                className="w-full flex items-center justify-between px-6 py-5 rounded-[24px] text-[15px] font-black text-slate-200 bg-[#161f37] border border-white/5 hover:text-white hover:bg-[#1e294a] hover:border-blue-500/20 transition-all text-left group shadow-sm cursor-pointer"
                                            >
                                                <div className="flex items-center gap-3.5">
                                                    <div className="bg-indigo-500/10 p-2 rounded-xl">
                                                        <Brain size={19} className="text-indigo-400 group-hover:scale-110 transition-transform" />
                                                    </div>
                                                    <span>Quiz AI</span>
                                                </div>
                                                <ExternalIcon size={14} className="opacity-40 group-hover:opacity-80 transition-opacity" />
                                            </button>
                                        )}

                                        {/* Kiểm tra Live custom link row */}
                                        {user?.role !== 'student' && (
                                            <button
                                                onClick={() => {
                                                    setShowMobileMenu(false);
                                                    if (configLinks.liveTestLink) handleRedirect(configLinks.liveTestLink);
                                                    else alert("Mục Kiểm tra Live chưa được cấu hình!");
                                                }}
                                                className="w-full flex items-center justify-between px-6 py-5 rounded-[24px] text-[15px] font-black text-slate-200 bg-[#161f37] border border-white/5 hover:text-white hover:bg-[#1e294a] hover:border-blue-500/20 transition-all text-left group shadow-sm cursor-pointer"
                                            >
                                                <div className="flex items-center gap-3.5">
                                                    <div className="bg-rose-500/10 p-2 rounded-xl">
                                                        <Video size={19} className="text-rose-400 group-hover:scale-110 transition-transform" />
                                                    </div>
                                                    <span>Kiểm tra Live</span>
                                                </div>
                                                <ExternalIcon size={14} className="opacity-40 group-hover:opacity-80 transition-opacity" />
                                            </button>
                                        )}

                                        {/* Divider line before standard tabs */}
                                        <div className="border-t border-white/10 my-4"></div>

                                        {/* Standard Tab items */}
                                        {navItems.map(item => (
                                            <button
                                                key={item.id}
                                                onClick={() => {
                                                    handleNavClick(item.id);
                                                    setShowMobileMenu(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-6 py-5 rounded-[24px] text-[15px] font-black transition-all border cursor-pointer ${
                                                    view === item.id 
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/20' 
                                                        : 'text-slate-200 bg-[#161f37] border-white/5 hover:text-white hover:bg-[#1e294a]'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3.5">
                                                    <div className={view === item.id ? 'bg-white/10 p-2 rounded-xl' : 'bg-white/5 p-2 rounded-xl'}>
                                                        <item.icon size={19} className={view === item.id ? 'text-white' : 'text-slate-400'} />
                                                    </div>
                                                    <span>{item.label}</span>
                                                </div>
                                                {['elearning', 'conduct'].includes(item.id) && <ExternalIcon size={14} className={view === item.id ? 'text-white/80' : 'opacity-40'} />}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Drawer Footer */}
                            <div className="p-6 border-t border-white/10 shrink-0 bg-[#0c1322]">
                                <button
                                    onClick={() => {
                                        handleLogout();
                                        setShowMobileMenu(false);
                                    }}
                                    className="w-full bg-rose-950/30 hover:bg-rose-950/50 text-rose-400 hover:text-rose-300 border border-rose-500/20 py-4 rounded-2xl text-[14px] font-black transition-all flex items-center justify-center gap-2.5 active:scale-95 cursor-pointer shadow-md"
                                >
                                    <LogOut size={18} /> Đăng xuất tài khoản
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {configLinks.marqueeEnabled && configLinks.marqueeText && (
                <div className="bg-slate-900 border-b border-white/5 py-2 overflow-hidden relative flex items-center shadow-inner">
                    <div className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-slate-900 via-slate-900 to-transparent w-24 z-10 flex items-center pl-4 gap-1.5 shrink-0">
                        <Bell size={14} className="text-amber-400 animate-bounce" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">BẢN TIN:</span>
                    </div>
                    <div className="w-full whitespace-nowrap overflow-hidden">
                        <div 
                            className="animate-marquee inline-block font-extrabold text-amber-300 text-[13px] tracking-wide"
                            style={{
                                animationDuration: configLinks.marqueeSpeed === 'slow' ? '45s' : configLinks.marqueeSpeed === 'fast' ? '15s' : '28s'
                            }}
                        >
                            {configLinks.marqueeText}
                        </div>
                    </div>
                    <div className="absolute right-0 top-0 bottom-0 bg-gradient-to-l from-slate-900 to-transparent w-16 z-10" />
                </div>
            )}

            <main className="flex-1 overflow-hidden relative">
                <div className={`h-full overflow-y-auto no-scrollbar container mx-auto ${view === 'public_chat' ? 'px-1 sm:px-6 md:px-12 lg:px-16 py-1 sm:py-6' : 'px-8 md:px-12 lg:px-16 py-6'}`}>
                    {view === 'resources' && <ResourcesPage user={user} systemYear={systemYear} />}
                    {view === 'assignments' && <AssignmentsPage user={user} />}
                    {view === 'mock_test' && <MockTestPage user={user} systemYear={systemYear} />}
                    {view === 'public_chat' && <PublicChatPage user={user} />}
                    {view === 'documents' && <DocumentsPage user={user} systemYear={systemYear} />}
                    {view === 'classes' && <ClassesPage user={user} />}
                    {view === 'live' && <LiveClassPage user={user} />}
                    {view === 'games' && <GamesPage user={user} />}
                    {view === 'learning_repo' && <LearningRepoPage user={user} />}
                    {view === 'smart_repo' && <SmartRepoPage user={user} />}
                    {view === 'admin' && user.role === 'admin' && <AdminPage />}
                </div>
            </main>

            {/* Quảng cáo & Bản tin banner động dưới chân trang */}
            <footer className="bg-slate-950 border-t border-white/10 py-3.5 overflow-hidden relative flex items-center justify-center min-h-[54px] shadow-2xl shrink-0 px-6">
                <div className="w-full max-w-4xl text-center overflow-hidden h-6 flex items-center justify-center">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={bannerIndex}
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -15 }}
                            transition={{ duration: 0.5, ease: "easeInOut" }}
                            className="font-black text-amber-300 text-[12.5px] md:text-[14px] tracking-wider text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] leading-none select-none"
                        >
                            {bannerLines[bannerIndex]}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </footer>
            
            {view !== 'live' && (
                <motion.a 
                    href="https://zalo.me/0963916237" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="hidden sm:flex fixed bottom-16 right-6 w-12 h-12 rounded-2xl items-center justify-center z-[2000] shadow-xl border-2 border-white cursor-pointer overflow-visible bg-[#0068FF]"
                    initial={{ scale: 0.95 }}
                    animate={{ 
                        scale: [1, 1.05, 1],
                        boxShadow: [
                            "0 4px 20px rgba(0, 104, 255, 0.35), 0 0 0 0px rgba(0, 104, 255, 0.5)",
                            "0 4px 20px rgba(0, 104, 255, 0.35), 0 0 0 12px rgba(0, 104, 255, 0)",
                            "0 4px 20px rgba(0, 104, 255, 0.35), 0 0 0 0px rgba(0, 104, 255, 0)"
                        ]
                    }}
                    transition={{ 
                        scale: { repeat: Infinity, duration: 2.8, ease: "easeInOut" },
                        boxShadow: { repeat: Infinity, duration: 2.8, ease: "easeInOut" }
                    }}
                    whileHover={{ scale: 1.15, rotate: [0, -3, 3, -3, 0], transition: { duration: 0.5 } }}
                >
                    {/* Floating Tooltip Label */}
                    <div className="absolute -top-9 bg-white text-[#0068FF] font-black text-[10px] md:text-[11px] px-2.5 py-1 rounded-[10px] shadow-md border border-slate-100 whitespace-nowrap leading-none">
                        Hỗ trợ Zalo
                    </div>

                    <svg viewBox="0 0 100 100" className="w-8 h-8 select-none" xmlns="http://www.w3.org/2000/svg">
                        <text x="50" y="60" fontFamily="system-ui, -apple-system, sans-serif" fontWeight="950" fontSize="29" fill="white" textAnchor="middle" letterSpacing="-1.5">Zalo</text>
                    </svg>
                    {/* Active online status badge */}
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                </motion.a>
            )}

            <Modal isOpen={showDepositModal} onClose={() => setShowDepositModal(null)} title="Nạp Xu vào tài khoản">
                <div className="space-y-6">
                    <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                        <label className="block text-[11px] font-bold text-emerald-700 uppercase tracking-widest mb-2">Nhập số tiền muốn nạp (VNĐ)</label>
                        <div className="flex items-center gap-3">
                            <input 
                                type="number" 
                                className="flex-1 bg-white border-2 border-emerald-200 p-4 rounded-xl text-2xl font-black text-slate-800 outline-none focus:border-emerald-500" 
                                value={depositAmount}
                                onChange={(e) => setDepositAmount(Number(e.target.value))}
                                step="1000"
                                min="1000"
                            />
                            <span className="font-bold text-slate-400 text-lg">VNĐ</span>
                        </div>
                        <p className="text-[10px] text-emerald-600 font-bold mt-2 italic">* 1 VNĐ = 1 Xu hệ thống</p>
                    </div>

                    <div className="flex justify-center">
                        <div className="p-3 bg-white border-2 border-slate-100 rounded-[32px] shadow-lg">
                            <img 
                                src={`https://img.vietqr.io/image/MB-0963916237-compact2.png?amount=${depositAmount}&addInfo=${encodeURIComponent(`NAP XU UID ${user.uid}`)}`} 
                                className="w-56 h-56 object-contain rounded-2xl"
                                alt="Mã QR Nạp Tiền"
                            />
                        </div>
                    </div>

                    <div className="space-y-3 text-center">
                        <div className="flex items-center justify-center gap-2 text-slate-800 font-bold">
                            <Landmark size={18} className="text-blue-600" />
                            <span>MB Bank: 0963916237</span>
                        </div>
                        <p className="text-[12px] font-bold text-slate-500 uppercase tracking-widest">Chủ TK: Nông Xuân Khánh</p>
                    </div>

                    <a 
                        href={`https://zalo.me/0963916237?text=${encodeURIComponent(`Chào Admin, tôi là ${user.name} (UID: ${user.uid}), tôi vừa nạp ${depositAmount.toLocaleString()} VNĐ vào tài khoản. Vui lòng kiểm tra và cộng Xu giúp tôi!`)}`} 
                        target="_blank" 
                        rel="noreferrer"
                        className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-[14px] shadow-xl flex items-center justify-center gap-2 hover:bg-blue-700 transition-all"
                    >
                        <MessageCircle size={18} /> Gửi xác nhận qua Zalo
                    </a>
                </div>
            </Modal>

            <Modal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} title="Nâng cấp đặc quyền VIP">
                <div className="space-y-4">
                    {user?.role === 'admin' && (
                        <div className="bg-blue-50/75 border border-blue-100 p-4 rounded-[24px] mb-2 space-y-3">
                            <div className="flex justify-between items-center">
                                <h4 className="text-[12px] font-black text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <ShieldCheck size={15} /> Quản lý gói cước (Admin)
                                </h4>
                                <button
                                    onClick={() => setShowAddVipPackageForm(!showAddVipPackageForm)}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer"
                                >
                                    {showAddVipPackageForm ? "Đóng form" : <><Plus size={13} /> Thêm gói mới</>}
                                </button>
                            </div>
                            
                            {showAddVipPackageForm && (
                                <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-blue-100 animate-fade-in text-left">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="col-span-2">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Tên gói cước</label>
                                            <input 
                                                type="text"
                                                placeholder="Ví dụ: VIP Premium, VIP Giáo viên..."
                                                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                                                value={newVipName}
                                                onChange={e => setNewVipName(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Giá tiền (VNĐ)</label>
                                            <input 
                                                type="number"
                                                placeholder="Ví dụ: 100000"
                                                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                                                value={newVipPrice || ''}
                                                onChange={e => setNewVipPrice(Number(e.target.value))}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Thời hạn (ngày)</label>
                                            <input 
                                                type="number"
                                                placeholder="Ví dụ: 30"
                                                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                                                value={newVipDurationDays || ''}
                                                onChange={e => setNewVipDurationDays(Number(e.target.value))}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Hạn mức giao bài</label>
                                            <input 
                                                type="number"
                                                placeholder="Ví dụ: 10"
                                                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                                                value={newVipAssignmentQuota || ''}
                                                onChange={e => setNewVipAssignmentQuota(Number(e.target.value))}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Hạn mức tạo lớp</label>
                                            <input 
                                                type="number"
                                                placeholder="Ví dụ: 5"
                                                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                                                value={newVipClassQuota || ''}
                                                onChange={e => setNewVipClassQuota(Number(e.target.value))}
                                            />
                                        </div>
                                        <div className="col-span-2">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Hạn mức lượt làm bài</label>
                                            <input 
                                                type="number"
                                                placeholder="Ví dụ: 50"
                                                className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all"
                                                value={newVipAttemptQuota || ''}
                                                onChange={e => setNewVipAttemptQuota(Number(e.target.value))}
                                            />
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleAddVipPackage}
                                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-md shadow-emerald-500/10 cursor-pointer"
                                    >
                                        <PlusCircle size={15} /> Lưu gói cước mới
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {vipPackages.map(pkg => (
                        <div key={pkg.id} className="p-5 rounded-[24px] border-2 border-slate-100 flex justify-between items-center transition-all bg-slate-50/50 hover:bg-white hover:border-amber-400 group">
                            <div className="flex flex-col">
                                <h4 className="font-bold text-slate-800 text-[15px] group-hover:text-amber-600">{pkg.name}</h4>
                                <div className="mt-1 flex flex-wrap gap-2">
                                    <span className="text-[11px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md font-bold">{pkg.durationDays} ngày</span>
                                    <span className="text-[11px] bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-md font-bold">{pkg.assignmentQuota} giao bài</span>
                                    <span className="text-[11px] bg-purple-50 text-purple-600 px-2 py-0.5 rounded-md font-bold flex items-center gap-1"><LayoutGrid size={10}/> {pkg.classQuota || 0} lớp học</span>
                                    <span className="text-[11px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-md font-bold flex items-center gap-1"><Edit3 size={10}/> {pkg.attemptQuota || 0} lượt làm bài</span>
                                </div>
                                <p className="text-[16px] font-black text-blue-600 mt-2">{pkg.price.toLocaleString()}đ</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => setSelectedPkgForPay(pkg)}
                                    className="bg-amber-500 text-slate-900 px-4 py-2 rounded-xl font-bold text-[12px] shadow-md hover:bg-amber-600 transition-all cursor-pointer shrink-0"
                                >
                                    Đăng ký
                                </button>
                                {user?.role === 'admin' && (
                                    <button 
                                        onClick={() => handleDeleteVipPackage(pkg.id)}
                                        className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-all cursor-pointer shrink-0"
                                        title="Xóa gói cước"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                    {vipPackages.length === 0 && <p className="text-center py-10 text-slate-400 text-xs font-bold">Đang cập nhật các gói...</p>}
                </div>
            </Modal>

            <Modal isOpen={!!selectedPkgForPay} onClose={() => setSelectedPkgForPay(null)} title={`Thanh toán: ${selectedPkgForPay?.name}`}>
                {selectedPkgForPay && (
                    <div className="space-y-6 text-center">
                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 mb-4">
                            <p className="text-[13px] font-bold text-amber-800">Vui lòng quét mã QR bên dưới để thanh toán số tiền <span className="text-blue-600 font-black">{selectedPkgForPay.price.toLocaleString()}đ</span></p>
                        </div>
                        
                        <div className="flex justify-center">
                            <div className="p-3 bg-white border-2 border-slate-100 rounded-[32px] shadow-lg">
                                <img 
                                    src={`https://img.vietqr.io/image/MB-0963916237-compact2.png?amount=${selectedPkgForPay.price}&addInfo=${encodeURIComponent(`DK VIP ${selectedPkgForPay.name} UID ${user.uid}`)}`} 
                                    className="w-56 h-56 object-contain rounded-2xl"
                                    alt="Mã QR"
                                />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <p className="text-[13px] font-bold text-slate-800">Ngân hàng MB: 0963916237</p>
                            <p className="text-[12px] font-bold text-slate-500">Nông Xuân Khánh</p>
                        </div>

                        <a 
                            href={`https://zalo.me/0963916237?text=${encodeURIComponent(`Chào Admin, tôi là ${user.name} (UID: ${user.uid}), tôi vừa thanh toán ${selectedPkgForPay.price.toLocaleString()}đ để đăng ký gói VIP: ${selectedPkgForPay.name}. Vui lòng kích hoạt giúp tôi!`)}`} 
                            target="_blank" 
                            rel="noreferrer"
                            className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-[14px] shadow-xl flex items-center justify-center gap-2 hover:bg-blue-700 transition-all"
                        >
                            <MessageCircle size={18} /> Gửi minh chứng qua Zalo
                        </a>
                    </div>
                )}
            </Modal>

            <Modal isOpen={showProfileModal} onClose={() => setShowProfileModal(false)} title="Thông tin cá nhân">
                <div className="space-y-4">
                    {/* Avatar Upload Section */}
                    <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="relative group cursor-pointer" onClick={() => avatarFileInputRef.current?.click()}>
                            <div className="w-24 h-24 rounded-full border-4 border-blue-500/30 overflow-hidden shadow-lg flex items-center justify-center bg-slate-200">
                                {profileAvatarUrl ? (
                                    <img src={profileAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-3xl font-black text-blue-600">
                                        {(profileName || user.name || 'U').charAt(0).toUpperCase()}
                                    </span>
                                )}
                            </div>
                            <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                                <Camera className="text-white" size={24} />
                            </div>
                            <button
                                type="button"
                                className="absolute bottom-0 right-0 bg-blue-600 text-white p-2 rounded-full shadow-lg hover:bg-blue-700 transition-all border-2 border-white"
                                title="Đổi ảnh đại diện"
                            >
                                <Camera size={14} />
                            </button>
                        </div>

                        <input
                            type="file"
                            ref={avatarFileInputRef}
                            accept="image/*"
                            className="hidden"
                            onChange={handleAvatarFileSelect}
                        />

                        <div className="flex items-center gap-3 mt-2">
                            <button
                                type="button"
                                onClick={() => avatarFileInputRef.current?.click()}
                                className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 transition-all cursor-pointer flex items-center gap-1.5"
                            >
                                <Camera size={13} />
                                Tải ảnh đại diện lên
                            </button>
                            {profileAvatarUrl && (
                                <button
                                    type="button"
                                    onClick={() => setProfileAvatarUrl('')}
                                    className="text-xs font-bold text-rose-500 hover:text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200 transition-all cursor-pointer"
                                >
                                    Xóa ảnh
                                </button>
                            )}
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                            Tên đăng nhập (Mặc định - Không thể thay đổi)
                        </label>
                        <input 
                            type="text" 
                            className="w-full bg-slate-100 p-3 rounded-xl font-bold text-slate-500 border border-slate-200 cursor-not-allowed outline-none" 
                            value={user.uid === 'admin' ? 'khanh92.toan@gmail.com' : user.uid}
                            disabled
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                            Cấp bậc tài khoản
                        </label>
                        <div className="w-full bg-slate-100 p-3 rounded-xl font-bold text-slate-700 border border-slate-200 flex items-center gap-2">
                            {renderUserTierBadge(user)}
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                            Tên hiển thị
                        </label>
                        <input 
                            type="text" 
                            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all" 
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            placeholder="Nhập họ và tên hiển thị"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                            Tên trường học
                        </label>
                        <input 
                            type="text" 
                            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all" 
                            value={profileSchool}
                            onChange={(e) => setProfileSchool(e.target.value)}
                            placeholder="Nhập tên trường học"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                            Số điện thoại
                        </label>
                        <input 
                            type="text" 
                            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all" 
                            value={profilePhone}
                            onChange={(e) => setProfilePhone(e.target.value)}
                            placeholder="Nhập số điện thoại"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                            Mật khẩu mới (Để trống nếu không muốn thay đổi)
                        </label>
                        <div className="relative">
                            <input 
                                type={showProfilePassword ? "text" : "password"} 
                                className="w-full bg-slate-50 border border-slate-200 p-3 pr-12 rounded-xl font-bold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition-all" 
                                value={profilePassword}
                                onChange={(e) => setProfilePassword(e.target.value)}
                                placeholder="Nhập mật khẩu mới tại đây"
                            />
                            <button
                                type="button"
                                onClick={() => setShowProfilePassword(!showProfilePassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                            >
                                {showProfilePassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                        <button 
                            type="button" 
                            onClick={() => setShowProfileModal(false)}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[13px] transition-all"
                        >
                            Hủy bỏ
                        </button>
                        <button 
                            type="button" 
                            onClick={() => handleUpdateProfile(profileName, profileSchool, profilePhone, profilePassword)}
                            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-[13px] shadow-lg shadow-blue-500/20 transition-all"
                        >
                            Cập nhật
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Modal Đánh giá và Bình luận */}
            <Modal isOpen={showRatingModal} onClose={() => setShowRatingModal(false)} title="Đánh giá & Bình luận hệ thống">
                <div className="space-y-6">
                    {/* Admin Management Panel for Ratings */}
                    {user && user.role === 'admin' && (
                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl text-white space-y-3 shadow-lg">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Sparkles size={18} className="text-amber-400" />
                                    <h5 className="font-extrabold text-[13px] text-amber-300 uppercase tracking-wide">
                                        Quản trị Đánh giá Tự động
                                    </h5>
                                </div>
                                
                                <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700">
                                    <span className="text-[11px] font-bold text-slate-300">
                                        Đánh giá tự động: <strong className={configLinks.autoRatingEnabled ? 'text-emerald-400' : 'text-slate-400'}>{configLinks.autoRatingEnabled ? 'BẬT' : 'TẮT'}</strong>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleToggleAutoRating}
                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                                            configLinks.autoRatingEnabled ? 'bg-emerald-500' : 'bg-slate-600'
                                        }`}
                                        title="Bật/Tắt tự động đánh giá 5 sao khi tài khoản mới tham gia"
                                    >
                                        <span
                                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                                configLinks.autoRatingEnabled ? 'translate-x-5' : 'translate-x-1'
                                            }`}
                                        />
                                    </button>
                                </div>
                            </div>

                            <p className="text-[11px] text-slate-300 font-medium leading-relaxed">
                                Cho phép tự động đánh giá 5 sao và bình luận tích cực cho tất cả thành viên trên hệ thống hoặc khi tài khoản mới đăng nhập.
                            </p>

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                                <button
                                    type="button"
                                    disabled={isGeneratingAutoRatings}
                                    onClick={handleBatchAutoRateAllMembers}
                                    className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 font-extrabold text-[12px] rounded-xl flex items-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50"
                                >
                                    <Sparkles size={14} />
                                    {isGeneratingAutoRatings ? 'Đang tạo đánh giá...' : 'Tự động 5 sao cho TẤT CẢ thành viên'}
                                </button>

                                {allRatings.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleDeleteAllRatings}
                                        className="px-3 py-2 bg-rose-600/80 hover:bg-rose-600 text-white font-bold text-[12px] rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ml-auto"
                                    >
                                        <Trash2 size={14} />
                                        Xóa tất cả ({allRatings.length})
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Gửi đánh giá */}
                    <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100 space-y-4">
                        <h4 className="text-[13px] font-black text-indigo-600 uppercase tracking-wider">Chia sẻ trải nghiệm của bạn</h4>
                        
                        <div className="flex flex-col items-center py-2">
                            <div className="flex gap-1.5 justify-center mb-2">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => setUserRating(star)}
                                        className="p-1 focus:outline-none hover:scale-115 transition-all cursor-pointer"
                                    >
                                        <Star
                                            size={32}
                                            className={`${
                                                star <= userRating
                                                    ? 'text-amber-400 fill-amber-400'
                                                    : 'text-slate-300'
                                            } transition-colors`}
                                        />
                                    </button>
                                ))}
                            </div>
                            <span className="text-[11px] font-bold text-slate-400">
                                {userRating === 5 ? 'Tuyệt vời! Rất hài lòng' :
                                 userRating === 4 ? 'Tốt! Hài lòng' :
                                 userRating === 3 ? 'Bình thường' :
                                 userRating === 2 ? 'Chưa tốt lắm' : 'Cần cải thiện nhiều'}
                            </span>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Ý kiến bình luận</label>
                            <textarea
                                className="w-full bg-white border border-slate-200 p-3.5 rounded-2xl font-bold text-[13px] text-slate-800 outline-none focus:border-indigo-400 transition-all h-24 resize-none shadow-sm"
                                placeholder="Nhập ý kiến bình luận của bạn tại đây..."
                                value={userComment}
                                onChange={(e) => setUserComment(e.target.value)}
                            />
                        </div>

                        <button
                            type="button"
                            onClick={handleSubmitRating}
                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-2xl text-[13px] transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/10 cursor-pointer"
                        >
                            <Star size={16} className="fill-white text-white" />
                            Gửi đánh giá & Bình luận
                        </button>
                    </div>

                    {/* Danh sách đánh giá khác */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between px-1">
                            <h4 className="text-[13px] font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                Đánh giá từ các thành viên
                                <span className="bg-slate-100 text-slate-600 text-[11px] font-black px-2 py-0.5 rounded-full">
                                    {allRatings.length}
                                </span>
                            </h4>
                            
                            {allRatings.length > 0 && (
                                <div className="flex items-center gap-1 bg-amber-50 border border-amber-100 px-2.5 py-1 rounded-xl">
                                    <Star size={12} className="text-amber-400 fill-amber-400" />
                                    <span className="text-[12px] font-black text-amber-700">
                                        {(allRatings.reduce((sum, r) => sum + r.rating, 0) / allRatings.length).toFixed(1)}/5
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="max-h-72 overflow-y-auto pr-1 flex flex-col gap-3 no-scrollbar">
                            {allRatings.length === 0 ? (
                                <div className="text-center py-10 text-slate-400 font-bold text-[12px]">
                                    Chưa có đánh giá nào. Hãy là người đầu tiên đánh giá!
                                </div>
                            ) : (
                                allRatings.map((r, idx) => (
                                    <div key={r.id || idx} className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm hover:shadow-md transition-all flex flex-col gap-2 relative">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h5 className="font-bold text-[13px] text-slate-800 leading-none">{r.name}</h5>
                                                <span className="text-[10px] font-bold text-slate-400 mt-1 block">{r.school || 'THPT Ba Sơn'}</span>
                                            </div>
                                            
                                            <div className="flex gap-0.5">
                                                {[1, 2, 3, 4, 5].map((s) => (
                                                    <Star
                                                        key={s}
                                                        size={11}
                                                        className={s <= r.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                        
                                        <p className="text-[12px] font-bold text-slate-600 italic whitespace-pre-wrap">"{r.comment}"</p>
                                        
                                        <div className="flex items-center justify-between mt-1 pt-2 border-t border-slate-50 text-[10px] text-slate-400 font-bold">
                                            <span>
                                                {r.createdAt ? (r.createdAt.seconds ? new Date(r.createdAt.seconds * 1000).toLocaleDateString('vi-VN') : new Date(r.createdAt).toLocaleDateString('vi-VN')) : ''}
                                            </span>
                                            
                                            {(user.role === 'admin' || user.uid === r.uid) && (
                                                <button
                                                    onClick={() => handleDeleteRating(r.id || r.uid)}
                                                    className="text-rose-500 hover:text-rose-700 transition-colors p-1 cursor-pointer font-bold"
                                                    title="Xóa bình luận"
                                                >
                                                    Xóa
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Modal Chuông thông báo */}
            <Modal isOpen={showNotificationModal} onClose={() => setShowNotificationModal(false)} title="Thông báo hệ thống">
                <div className="space-y-4">
                    <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl flex items-start gap-3">
                        <Bell size={20} className="text-blue-600 shrink-0 mt-0.5" />
                        <div>
                            <h4 className="text-[13px] font-bold text-blue-900">Thông báo từ Ban quản trị</h4>
                            <p className="text-[11px] font-bold text-blue-700/80 mt-0.5">Nơi cập nhật những tin tức quan trọng, cập nhật học liệu số và các thông tin khẩn cấp từ Admin Nông Xuân Khánh.</p>
                        </div>
                    </div>

                    <div className="max-h-96 overflow-y-auto pr-1 flex flex-col gap-3 no-scrollbar">
                        {announcements.length === 0 ? (
                            <div className="text-center py-16 text-slate-400 font-bold text-[12px] flex flex-col items-center gap-3">
                                <Bell size={32} className="text-slate-300 stroke-[1.5]" />
                                Chưa có thông báo quan trọng nào từ hệ thống.
                            </div>
                        ) : (
                            announcements.map((ann) => {
                                const isExpanded = expandedAnnouncementId === ann.id;
                                const dateStr = ann.createdAt ? (ann.createdAt.seconds ? new Date(ann.createdAt.seconds * 1000).toLocaleString('vi-VN') : new Date(ann.createdAt).toLocaleString('vi-VN')) : 'Vừa xong';
                                return (
                                    <div 
                                        key={ann.id} 
                                        className={`border transition-all rounded-2xl overflow-hidden ${
                                            isExpanded 
                                                ? 'bg-slate-50 border-blue-400/50 shadow-md' 
                                                : 'bg-white border-slate-100 hover:border-slate-200 hover:shadow-sm'
                                        }`}
                                    >
                                        <button
                                            onClick={() => setExpandedAnnouncementId(isExpanded ? null : ann.id)}
                                            className="w-full text-left p-4 focus:outline-none flex justify-between items-start gap-4 transition-colors cursor-pointer"
                                        >
                                            <div className="space-y-1.5 flex-1 min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    {ann.important && (
                                                        <span className="bg-rose-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                                                            Quan trọng
                                                        </span>
                                                    )}
                                                    <span className="text-[10px] font-bold text-slate-400">{dateStr}</span>
                                                </div>
                                                <h4 className={`font-bold text-[14px] leading-snug transition-colors ${isExpanded ? 'text-blue-600' : 'text-slate-800'}`}>
                                                    {ann.title}
                                                </h4>
                                            </div>
                                            <div className="text-blue-500 font-bold text-[11px] shrink-0 hover:underline mt-0.5">
                                                {isExpanded ? 'Thu gọn' : 'Bấm xem'}
                                            </div>
                                        </button>

                                        {isExpanded && (
                                            <div className="px-4 pb-4 pt-1 border-t border-slate-100/60 bg-white animate-fade-in">
                                                <p className="text-[13px] font-bold text-slate-600 whitespace-pre-wrap leading-relaxed">
                                                    {ann.content}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </Modal>

            {/* Modal Hướng dẫn */}
            <Modal isOpen={showGuideModal} onClose={() => setShowGuideModal(false)} title="Hướng dẫn sử dụng hệ thống">
                <div className="space-y-5">
                    {user && user.role === 'admin' ? (
                        /* ADMIN VIEW */
                        <div className="space-y-4">
                            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex gap-3 items-start">
                                <span className="text-xl">🛠️</span>
                                <div className="space-y-1">
                                    <h4 className="text-[13px] font-black text-amber-800">Chế độ Quản trị viên (Admin)</h4>
                                    <p className="text-[11.5px] font-medium text-amber-700 leading-relaxed">
                                        Bạn có quyền quản lý danh sách bài hướng dẫn dưới đây. Nhập tiêu đề và đường link, sau đó nhấn nút lưu để cập nhật cho toàn hệ thống. Thành viên thường sẽ không nhìn thấy địa chỉ đường link trực tiếp mà chỉ có thể nhấp vào tiêu đề để mở bài viết.
                                    </p>
                                </div>
                            </div>

                            {/* Add Guide Form */}
                            <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-3.5 shadow-sm">
                                <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                    <Plus size={14} className="text-blue-500" /> Thêm bài hướng dẫn mới
                                </h4>
                                <div className="space-y-3">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 mb-1 block">Tiêu đề bài hướng dẫn</label>
                                        <input 
                                            type="text"
                                            placeholder="Ví dụ: Hướng dẫn kích hoạt tài khoản VIP..."
                                            className="w-full bg-white border border-slate-200 px-4 py-3 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 transition-all shadow-sm"
                                            value={newGuideTitle}
                                            onChange={(e) => setNewGuideTitle(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 mb-1 block">Đường dẫn liên kết (URL)</label>
                                        <input 
                                            type="text"
                                            placeholder="Ví dụ: https://docs.google.com/..."
                                            className="w-full bg-white border border-slate-200 px-4 py-3 rounded-xl text-xs font-mono text-slate-600 outline-none focus:border-blue-500 transition-all shadow-sm"
                                            value={newGuideUrl}
                                            onChange={(e) => setNewGuideUrl(e.target.value)}
                                        />
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!newGuideTitle.trim() || !newGuideUrl.trim()) {
                                            alert("Vui lòng nhập đầy đủ tiêu đề và liên kết hướng dẫn!");
                                            return;
                                        }
                                        const newList = [...editableGuides, { title: newGuideTitle.trim(), url: newGuideUrl.trim() }];
                                        setEditableGuides(newList);
                                        setNewGuideTitle('');
                                        setNewGuideUrl('');
                                    }}
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-500/10 cursor-pointer"
                                >
                                    <PlusCircle size={15} /> Thêm vào danh sách hướng dẫn
                                </button>
                            </div>

                            {/* List of guides for editing */}
                            <div className="space-y-2">
                                <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-1">Danh sách hướng dẫn hiện có ({editableGuides.length})</h4>
                                <div className="max-h-64 overflow-y-auto pr-1 flex flex-col gap-3.5 no-scrollbar">
                                    {editableGuides.length === 0 ? (
                                        <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-2xl text-[12px] font-bold text-slate-400">
                                            Chưa có bài hướng dẫn nào. Hãy thêm ở trên!
                                        </div>
                                    ) : (
                                        editableGuides.map((g, idx) => (
                                            <div key={idx} className="bg-white border border-slate-200 p-3.5 rounded-2xl shadow-sm space-y-3 relative group">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-[10px] font-black text-blue-500 bg-blue-50 px-2 py-0.5 rounded-md">Mục #{idx + 1}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const newList = editableGuides.filter((_, i) => i !== idx);
                                                            setEditableGuides(newList);
                                                        }}
                                                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-lg transition-all cursor-pointer"
                                                        title="Xóa mục này"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                                <div className="space-y-2">
                                                    <input 
                                                        type="text"
                                                        className="w-full bg-slate-50 border border-slate-100 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-400 transition-all"
                                                        value={g.title}
                                                        onChange={(e) => {
                                                            const newList = [...editableGuides];
                                                            newList[idx].title = e.target.value;
                                                            setEditableGuides(newList);
                                                        }}
                                                        placeholder="Tiêu đề bài viết"
                                                    />
                                                    <input 
                                                        type="text"
                                                        className="w-full bg-slate-50 border border-slate-100 px-3 py-2 rounded-xl text-[11px] font-mono text-slate-500 outline-none focus:bg-white focus:border-blue-400 transition-all"
                                                        value={g.url}
                                                        onChange={(e) => {
                                                            const newList = [...editableGuides];
                                                            newList[idx].url = e.target.value;
                                                            setEditableGuides(newList);
                                                        }}
                                                        placeholder="Liên kết URL"
                                                    />
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="flex gap-2.5 pt-4 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowGuideModal(false)}
                                    className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs transition-all cursor-pointer"
                                >
                                    Đóng
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await handleSaveGuides(editableGuides);
                                        setShowGuideModal(false);
                                    }}
                                    disabled={isSavingGuides}
                                    className="flex-[2] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                >
                                    {isSavingGuides ? 'Đang lưu...' : <><Save size={15} /> Lưu toàn bộ thay đổi</>}
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* USER / MEMBER VIEW */
                        <div className="space-y-4">
                            <p className="text-[12.5px] font-bold text-slate-500 leading-relaxed">
                                Danh sách các bài viết hướng dẫn sử dụng và tài liệu hỗ trợ dành riêng cho thành viên. Hãy nhấn vào từng tiêu đề để xem chi tiết bài viết:
                            </p>
                            <div className="max-h-96 overflow-y-auto pr-1 flex flex-col gap-2.5 no-scrollbar">
                                {guideLinksList.length === 0 ? (
                                    <div className="text-center py-16 text-slate-400 font-bold text-[12.5px] flex flex-col items-center gap-3">
                                        <BookOpen size={36} className="text-slate-300 stroke-[1.5]" />
                                        Hiện chưa có bài hướng dẫn nào được đăng tải từ hệ thống.
                                    </div>
                                ) : (
                                    guideLinksList.map((g, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => handleRedirect(g.url)}
                                            className="w-full text-left bg-slate-50 hover:bg-blue-50/50 border border-slate-100 hover:border-blue-100 p-4 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-4 group"
                                        >
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                                    <BookOpen size={16} />
                                                </div>
                                                <span className="font-bold text-[13.5px] text-slate-700 group-hover:text-blue-700 transition-colors leading-snug line-clamp-2">
                                                    {g.title}
                                                </span>
                                            </div>
                                            <div className="bg-white group-hover:bg-blue-600 w-8 h-8 rounded-xl flex items-center justify-center border border-slate-150 group-hover:border-blue-600 shadow-sm shrink-0 transition-all">
                                                <ExternalIcon size={14} className="text-slate-400 group-hover:text-white transition-colors" />
                                            </div>
                                        </button>
                                    ))
                                )}
                            </div>
                            <div className="pt-3 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setShowGuideModal(false)}
                                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-all cursor-pointer"
                                >
                                    Đóng
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </Modal>

            {/* Modal Cấu hình Nhóm Zalo (Admin Only) */}
            <Modal isOpen={showZaloModal} onClose={() => setShowZaloModal(false)} title="Cấu hình liên kết Nhóm Zalo">
                <div className="space-y-5">
                    <div className="bg-sky-50 border border-sky-100 rounded-2xl p-4 flex gap-3 items-start">
                        <span className="text-xl">💬</span>
                        <div className="space-y-1">
                            <h4 className="text-[13px] font-black text-sky-800">Cấu hình liên kết thư mục Nhóm Zalo</h4>
                            <p className="text-[11.5px] font-medium text-sky-700 leading-relaxed">
                                Quản trị viên dán đường dẫn (URL) của nhóm Zalo vào đây. Thành viên thường click trực tiếp vào thư mục "Nhóm Zalo" trên thanh tiêu đề sẽ tự động chuyển hướng sang tab mới để tham gia nhóm.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 mb-1 block">Liên kết Nhóm Zalo (URL)</label>
                            <input 
                                type="url"
                                placeholder="Ví dụ: https://zalo.me/g/..."
                                className="w-full bg-slate-50 border border-slate-200 px-4 py-3.5 rounded-xl text-xs font-mono text-slate-700 outline-none focus:bg-white focus:border-sky-500 transition-all shadow-sm"
                                value={tempZaloLink}
                                onChange={(e) => setTempZaloLink(e.target.value)}
                            />
                        </div>

                        <div className="flex gap-2.5 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setShowZaloModal(false)}
                                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-all cursor-pointer"
                            >
                                Đóng
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (tempZaloLink.trim()) {
                                        window.open(tempZaloLink.trim(), '_blank');
                                    } else {
                                        alert("Chưa cấu hình liên kết nhóm Zalo!");
                                    }
                                }}
                                className="flex-1 py-3 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                            >
                                <ExternalIcon size={13} /> Thử mở link
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    await handleSaveZaloLink(tempZaloLink);
                                    setShowZaloModal(false);
                                }}
                                disabled={isSavingZalo}
                                className="flex-[2] py-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs shadow-lg shadow-sky-500/20 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                                {isSavingZalo ? 'Đang lưu...' : <><Save size={14} /> Lưu liên kết</>}
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Modal Tin nhắn 1-1 với Admin */}
            <MessagesModal
                isOpen={showMessagesModal}
                onClose={() => setShowMessagesModal(false)}
                user={user}
            />
        </div>
    );
};


export default App;
