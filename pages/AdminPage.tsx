
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS, POTENTIAL_COLLECTIONS, SUBJECTS, ACCOUNT_COLLECTIONS, SUBJECT_CHAPTERS } from '../constants';
import { Users, Settings, Crown, Trash2, Plus, Edit2, ClipboardCheck, GraduationCap, UserCog, Coins, BookOpen, AppWindow, RefreshCcw, Search, Save, Loader2, FolderTree, ArrowRightLeft, ShieldCheck, PlayCircle, Table, Globe, Calendar, CheckCircle, Clock, CalendarDays, BookCheck, Link, BarChart3, TrendingUp, Key, ShieldAlert, ChevronRight, ArrowLeft, Folder, FileEdit, Filter, Copy, KeyRound, Smartphone, PenTool, Baby, Layers, HardDriveDownload, School, FileCheck, Edit3, LayoutGrid, MoveHorizontal, Download, UserPlus, PlusCircle, Bell } from 'lucide-react';
import { UserProfile, VipPackage, Resource, Game } from '../types';
import { Modal } from '../components/Modal';

export const AdminPage: React.FC = () => {
    const [currentTab, setCurrentTab] = useState<'teachers' | 'students' | 'resources' | 'games' | 'vips' | 'config'>('teachers');
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [vipPackages, setVipPackages] = useState<VipPackage[]>([]);
    const [allResources, setAllResources] = useState<Resource[]>([]);
    const [allGames, setAllGames] = useState<Game[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [globalSearch, setGlobalSearch] = useState('');
    
    // State cho Modals
    const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
    const [editingResource, setEditingResource] = useState<Resource | null>(null);
    const [editingVip, setEditingVip] = useState<VipPackage | null>(null);
    const [editingGame, setEditingGame] = useState<Game | null>(null);
    
    const [resFilterSubject, setResFilterSubject] = useState('all');
    const [resFilterGrade, setResFilterGrade] = useState('all');
    
    const [systemYear, setSystemYear] = useState('2025 - 2026');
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
    const [guideLinksList, setGuideLinksList] = useState<{ title: string, url: string }[]>([]);
    
    // Announcements (Thông báo quan trọng)
    const [announcements, setAnnouncements] = useState<{ id: string, title: string, content: string, createdAt: any, important?: boolean }[]>([]);
    const [annTitle, setAnnTitle] = useState('');
    const [annContent, setAnnContent] = useState('');
    const [annImportant, setAnnImportant] = useState(false);
    
    const hasLoaded = useRef(false);

    const TIERS_MAP = [
        { id: 'free', label: 'Miễn phí', color: 'text-slate-400 bg-slate-50' },
        { id: 'basic', label: 'Cơ bản', color: 'text-blue-600 bg-blue-50' },
        { id: 'gold', label: 'Gói Vàng', color: 'text-amber-600 bg-amber-50' },
        { id: 'diamond', label: 'Kim cương', color: 'text-purple-600 bg-purple-50' },
        { id: 'student_vip', label: 'Học sinh VIP', color: 'text-emerald-600 bg-emerald-50' }
    ];

    const RESOURCE_CATEGORIES = [
        { id: 'exam', label: 'Đề thi' },
        { id: 'lesson', label: 'Bài giảng' },
        { id: 'lesson_plan', label: 'Giáo án' },
        { id: 'online_lecture', label: 'Bài dạy Online' },
        { id: 'document', label: 'Tài liệu chia sẻ' }
    ];

    const isUserOnline = (lastActive: any) => {
        if (!lastActive) return false;
        const lastActiveTime = lastActive.seconds ? lastActive.seconds * 1000 : lastActive;
        return (Date.now() - lastActiveTime) < 5 * 60 * 1000;
    };

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        const resList: Resource[] = [];
        const gameList: Game[] = [];
        const userMap: Record<string, UserProfile> = {};
        const aids = Array.from(new Set([APP_ID, ...LEGACY_APP_IDS]));

        const scanPromises = aids.map(async (aid) => {
            const collectionsToScan = ['math_resources_v2', 'shared_documents', 'math_games'];
            const snaps = await Promise.all(collectionsToScan.map(col => db.collection(`artifacts/${aid}/public/data/${col}`).get()));

            snaps.forEach((snap, idx) => {
                const colName = collectionsToScan[idx];
                snap.docs.forEach(d => {
                    const data = { id: d.id, ...d.data(), _appSource: aid, _collection: colName };
                    if (colName === 'math_games') gameList.push(data as any);
                    else resList.push(data as any);
                });
            });

            try {
                const [userSnap, ...accSnaps] = await Promise.all([
                    db.collection(`artifacts/${aid}/public/data/system_users`).get(),
                    ...ACCOUNT_COLLECTIONS.map(col => db.collection(`artifacts/${aid}/public/data/${col}`).get())
                ]);

                userSnap.forEach(d => {
                    if (!userMap[d.id]) {
                        const data = d.data();
                        userMap[d.id] = { 
                            uid: d.id, 
                            ...data, 
                            school: (!data.school || data.school === 'Hệ thống') ? 'THPT Ba Sơn' : data.school,
                            _appSource: aid 
                        } as any;
                    }
                });

                accSnaps.forEach(snap => {
                    snap.forEach(d => {
                        const data = d.data();
                        if (userMap[d.id]) {
                            userMap[d.id].password = data.password || userMap[d.id].password;
                        } else {
                            userMap[d.id] = { 
                                uid: d.id, 
                                name: data.name || 'Thành viên mới', 
                                password: data.password || 'N/A', 
                                role: data.role || 'student', 
                                school: (!data.school || data.school === 'Hệ thống') ? 'THPT Ba Sơn' : data.school, 
                                _appSource: aid 
                            } as any;
                        }
                    });
                });
            } catch (e) {}
        });

        await Promise.all(scanPromises);
        const seenRes = new Set();
        setAllResources(resList.filter(r => { 
            const k = (r.embedUrl || r.id) + r.title; 
            if (seenRes.has(k)) return false; 
            seenRes.add(k); return true; 
        }));
        setAllGames(gameList);
        setUsers(Object.values(userMap));
        setIsLoading(false);
    }, []);

    useEffect(() => {
        if (!hasLoaded.current) { fetchData(); hasLoaded.current = true; }
        const unsubVips = db.collection(`artifacts/${APP_ID}/public/data/vip_packages`).onSnapshot(snap => {
            setVipPackages(snap.docs.map(d => ({ id: d.id, ...d.data() } as VipPackage)));
        });
        const unsubAnn = db.collection(`artifacts/${APP_ID}/public/data/announcements`)
            .orderBy('createdAt', 'desc')
            .onSnapshot(snap => {
                setAnnouncements(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
            }, err => console.error(err));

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
        return () => {
            unsubVips();
            unsubAnn();
            unsubConfig();
        };
    }, [fetchData]);

    const handleUpdateUser = async () => {
        if (!editingUser) return;
        const source = (editingUser as any)._appSource || APP_ID;
        try {
            const finalSchool = (!editingUser.school || editingUser.school === 'Hệ thống') ? 'THPT Ba Sơn' : editingUser.school;
            let subEnd = editingUser.subscriptionEnd;
            if (typeof subEnd === 'string') subEnd = firebase.firestore.Timestamp.fromDate(new Date(subEnd));

            const updatedProfile = { 
                ...editingUser, 
                school: finalSchool, 
                subscriptionEnd: subEnd,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp() 
            };
            
            await db.doc(`artifacts/${source}/public/data/system_users/${editingUser.uid}`).set(updatedProfile, { merge: true });
            const updateAccPromises = ACCOUNT_COLLECTIONS.map(async (col) => {
                const accRef = db.doc(`artifacts/${source}/public/data/${col}/${editingUser.uid}`);
                const accSnap = await accRef.get();
                if (accSnap.exists) {
                    return accRef.update({ name: editingUser.name, password: editingUser.password, school: finalSchool, phone: editingUser.phone || '' });
                }
            });
            await Promise.all(updateAccPromises);
            setEditingUser(null); fetchData(); alert("Đã cập nhật hồ sơ & trường học!");
        } catch (e) { alert("Lỗi: " + e); }
    };

    const handleUpdateResource = async () => {
        if (!editingResource) return;
        try {
            const source = (editingResource as any)._appSource || APP_ID;
            let currentCollection = (editingResource as any)._collection || 'math_resources_v2';
            let targetCollection = editingResource.category === 'document' ? 'shared_documents' : 'math_resources_v2';
            
            if (currentCollection !== targetCollection) {
                await db.doc(`artifacts/${source}/public/data/${currentCollection}/${editingResource.id}`).delete();
            }

            const saveData = {
                ...editingResource,
                price: Number(editingResource.price),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            delete (saveData as any)._appSource;
            delete (saveData as any)._collection;

            await db.doc(`artifacts/${source}/public/data/${targetCollection}/${editingResource.id}`).set(saveData, { merge: true });
            
            setEditingResource(null); fetchData(); alert("Đã cập nhật thông tin học liệu!");
        } catch (e) { alert("Lỗi cập nhật: " + e); }
    };

    const handleUpdateVip = async () => {
        if (!editingVip) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/vip_packages/${editingVip.id}`).set({
                ...editingVip,
                price: Number(editingVip.price),
                durationDays: Number(editingVip.durationDays),
                assignmentQuota: Number(editingVip.assignmentQuota),
                attemptQuota: Number(editingVip.attemptQuota),
                classQuota: Number(editingVip.classQuota),
                appQuota: Number(editingVip.appQuota),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            setEditingVip(null); alert("Cập nhật gói VIP thành công!");
        } catch (e) { alert("Lỗi: " + e); }
    };

    const handleUpdateGame = async () => {
        if (!editingGame) return;
        try {
            const source = (editingGame as any)._appSource || APP_ID;
            await db.doc(`artifacts/${source}/public/data/math_games/${editingGame.id}`).set({
                ...editingGame,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            setEditingGame(null); fetchData(); alert("Đã cập nhật App!");
        } catch (e) { alert("Lỗi: " + e); }
    };

    const handleDeleteUser = async (userProfile: UserProfile) => {
        if (!confirm(`Xác nhận xóa thành viên "${userProfile.name}" (UID: ${userProfile.uid})? Thao tác này không thể hoàn tác!`)) return;
        try {
            const source = (userProfile as any)._appSource || APP_ID;
            await db.doc(`artifacts/${source}/public/data/system_users/${userProfile.uid}`).delete();
            const deleteAccPromises = ACCOUNT_COLLECTIONS.map(col => db.doc(`artifacts/${source}/public/data/${col}/${userProfile.uid}`).delete());
            await Promise.all(deleteAccPromises);
            alert("Đã xóa thành viên thành công!");
            fetchData();
        } catch (e) { alert("Lỗi xóa: " + e); }
    };

    const handleSaveGlobalConfig = async () => {
        setIsLoading(true);
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/system_config/global`).set({
                ...configLinks,
                guideLinksList,
                systemYear,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            alert("Đã lưu cấu hình hệ thống thành công!");
        } catch (e) {
            alert("Lỗi lưu cấu hình: " + e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!annTitle.trim() || !annContent.trim()) {
            alert('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo!');
            return;
        }
        setIsLoading(true);
        try {
            await db.collection(`artifacts/${APP_ID}/public/data/announcements`).add({
                title: annTitle.trim(),
                content: annContent.trim(),
                important: annImportant,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            setAnnTitle('');
            setAnnContent('');
            setAnnImportant(false);
            alert('Đăng thông báo thành công!');
        } catch (err: any) {
            alert('Lỗi đăng thông báo: ' + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteAnnouncement = async (annId: string) => {
        if (!confirm('Bạn có chắc chắn muốn xóa thông báo này?')) return;
        setIsLoading(true);
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/announcements/${annId}`).delete();
            alert('Xóa thông báo thành công!');
        } catch (err: any) {
            alert('Lỗi xóa thông báo: ' + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const sortedUsers = useMemo(() => {
        return users
            .filter(u => u.role === (currentTab === 'teachers' ? 'teacher' : 'student'))
            .filter(u => u.name?.toLowerCase().includes(globalSearch.toLowerCase()) || u.uid?.toLowerCase().includes(globalSearch.toLowerCase()))
            .sort((a, b) => (isUserOnline(b.lastActive) ? 1 : 0) - (isUserOnline(a.lastActive) ? 1 : 0));
    }, [users, currentTab, globalSearch]);

    // Thống kê tổng quan
    const stats = useMemo(() => {
        const teachers = users.filter(u => u.role === 'teacher').length;
        const students = users.filter(u => u.role === 'student').length;
        return {
            total: users.length,
            teachers,
            students
        };
    }, [users]);

    const filteredResources = useMemo(() => {
        return allResources.filter(r => {
            const matchesSearch = !globalSearch || r.title.toLowerCase().includes(globalSearch.toLowerCase());
            const matchesSubject = resFilterSubject === 'all' || r.subject === resFilterSubject;
            const matchesGrade = resFilterGrade === 'all' || r.grade === resFilterGrade;
            return matchesSearch && matchesSubject && matchesGrade;
        });
    }, [allResources, resFilterSubject, resFilterGrade, globalSearch]);

    const getUserTierDisplay = (u: UserProfile) => {
        if (u.role === 'admin') {
            return { label: 'Admin', color: 'text-purple-600 bg-purple-50 border border-purple-200' };
        }
        
        const isVip = u.tier !== 'free';
        let daysLeft = 0;
        if (isVip && u.subscriptionEnd) {
            const endTime = u.subscriptionEnd.seconds 
                ? u.subscriptionEnd.seconds * 1000 
                : new Date(u.subscriptionEnd).getTime();
            const diffMs = endTime - Date.now();
            if (diffMs > 0) {
                daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
            }
        }
        
        if (isVip && (!u.subscriptionEnd || daysLeft > 0)) {
            return { 
                label: `Pro (${u.subscriptionEnd ? `${daysLeft} ngày` : 'Vĩnh viễn'})`, 
                color: 'text-amber-600 bg-amber-50 border border-amber-200' 
            };
        }
        
        return { label: 'Free', color: 'text-slate-400 bg-slate-50 border border-slate-100' };
    };

    const formatDateForInput = (timestamp: any) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        if (isNaN(date.getTime())) return '';
        return date.toISOString().split('T')[0];
    };

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            <div className="flex justify-between items-center bg-white p-6 rounded-[32px] shadow-sm border border-slate-100">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3"><ShieldAlert className="text-rose-600" /> Quản trị Hệ thống</h2>
                    <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest">Trung tâm điều hành - Nông Xuân Khánh</p>
                </div>
                <button onClick={fetchData} className="p-3 bg-slate-100 text-slate-600 rounded-2xl hover:bg-blue-600 hover:text-white transition-all shadow-sm">
                    <RefreshCcw size={20} className={isLoading ? 'animate-spin' : ''}/>
                </button>
            </div>

            {/* Mục thống kê tổng quan */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex items-center gap-5 group hover:shadow-xl transition-all">
                    <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-[22px] flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                        <Users size={32} />
                    </div>
                    <div>
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Tổng thành viên</p>
                        <h3 className="text-3xl font-black text-slate-900 leading-none mt-1">{stats.total.toLocaleString()}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex items-center gap-5 group hover:shadow-xl transition-all">
                    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-[22px] flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                        <UserCog size={32} />
                    </div>
                    <div>
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Tổng Giáo viên</p>
                        <h3 className="text-3xl font-black text-blue-600 leading-none mt-1">{stats.teachers.toLocaleString()}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex items-center gap-5 group hover:shadow-xl transition-all">
                    <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-[22px] flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                        <GraduationCap size={32} />
                    </div>
                    <div>
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Tổng Học sinh</p>
                        <h3 className="text-3xl font-black text-emerald-600 leading-none mt-1">{stats.students.toLocaleString()}</h3>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden min-h-[600px] flex flex-col">
                <div className="flex overflow-x-auto no-scrollbar border-b border-slate-50 bg-slate-50/30">
                    {[
                        { id: 'teachers', label: 'Giáo viên', icon: UserCog },
                        { id: 'students', label: 'Học sinh', icon: GraduationCap },
                        { id: 'vips', label: 'Gói VIP', icon: Crown },
                        { id: 'resources', label: 'Học liệu', icon: BookOpen },
                        { id: 'games', label: 'Game & App', icon: AppWindow },
                        { id: 'config', label: 'Cấu hình', icon: Settings }
                    ].map(tab => (
                        <button key={tab.id} onClick={() => setCurrentTab(tab.id as any)} className={`flex items-center gap-2 px-8 py-5 text-[14px] font-bold transition-all border-b-4 whitespace-nowrap ${currentTab === tab.id ? 'border-blue-600 text-blue-600 bg-white shadow-sm' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                            <tab.icon size={20}/> {tab.label}
                        </button>
                    ))}
                </div>

                <div className="p-6 flex-1 flex flex-col">
                    {isLoading && currentTab !== 'config' ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-300 gap-4">
                            <Loader2 size={40} className="animate-spin text-blue-500" /><p className="text-[12px] font-black uppercase tracking-widest">Đang kết nối dữ liệu...</p>
                        </div>
                    ) : (
                        <>
                        {currentTab !== 'config' && (
                            <div className="relative mb-6">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18}/>
                                <input type="text" placeholder="Tìm kiếm nhanh..." className="w-full bg-slate-50 border border-slate-200 p-4 pl-12 rounded-2xl text-[14px] font-bold outline-none focus:border-blue-300 transition-all" value={globalSearch} onChange={e => setGlobalSearch(e.target.value)} />
                            </div>
                        )}

                        {(currentTab === 'teachers' || currentTab === 'students') && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[1200px]">
                                    <thead>
                                        <tr className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                                            <th className="p-4">Thành viên</th>
                                            <th className="p-4">Số điện thoại</th>
                                            <th className="p-4">Cơ sở / Trường học</th>
                                            <th className="p-4">Tài khoản</th>
                                            <th className="p-4">Số dư</th>
                                            <th className="p-4">Hạn VIP</th>
                                            <th className="p-4">Cấp bậc</th>
                                            <th className="p-4 text-right">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {sortedUsers.map(u => (
                                            <tr key={u.uid} className="hover:bg-slate-50 transition-colors group">
                                                <td className="p-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="relative shrink-0">
                                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${isUserOnline(u.lastActive) ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-400' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
                                                                {(u.name || '?').charAt(0).toUpperCase()}
                                                            </div>
                                                            {isUserOnline(u.lastActive) ? (
                                                                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5" title="Đang Online">
                                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                                                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-white"></span>
                                                                </span>
                                                            ) : (
                                                                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-slate-300 border border-white" title="Ngoại tuyến"></span>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-sm font-bold text-slate-800">{u.name}</p>
                                                                {isUserOnline(u.lastActive) && (
                                                                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Online
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[10px] text-slate-400 font-bold">UID: {u.uid}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    <span className="text-[12px] font-bold text-slate-700 bg-slate-100 px-2.5 py-1.5 rounded-xl border border-slate-200">
                                                        {u.phone || '---'}
                                                    </span>
                                                </td>
                                                <td className="p-4">
                                                    <div className="flex items-center gap-2 text-[12px] font-bold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 w-fit">
                                                        <School size={14} className="text-blue-400"/>
                                                        {u.school || 'Hệ thống'}
                                                    </div>
                                                </td>
                                                <td className="p-4"><code className="text-[12px] font-black text-slate-700 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">{u.password || '---'}</code></td>
                                                <td className="p-4 font-black text-amber-600">{(u.balance || 0).toLocaleString()} Xu</td>
                                                <td className="p-4 text-[12px] font-bold text-slate-500">{u.subscriptionEnd ? formatDateForInput(u.subscriptionEnd) : 'Vĩnh viễn'}</td>
                                                <td className="p-4">
                                                    {(() => {
                                                        const tierInfo = getUserTierDisplay(u);
                                                        return (
                                                            <span className={`text-[10px] font-black px-3 py-1.5 rounded-full ${tierInfo.color}`}>
                                                                {tierInfo.label}
                                                            </span>
                                                        );
                                                    })()}
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="flex justify-end gap-1">
                                                        <button onClick={() => setEditingUser(u)} className="p-2.5 text-blue-600 hover:bg-blue-50 rounded-xl transition-all" title="Chỉnh sửa hồ sơ"><Edit2 size={18}/></button>
                                                        <button onClick={() => handleDeleteUser(u)} className="p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl transition-all" title="Xóa thành viên"><Trash2 size={18}/></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {currentTab === 'resources' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[1000px]">
                                    <thead className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                                        <tr>
                                            <th className="p-4">Học liệu / Tác giả</th>
                                            <th className="p-4">Phân loại</th>
                                            <th className="p-4">Vị trí (Môn - Lớp)</th>
                                            <th className="p-4">Chương bài</th>
                                            <th className="p-4">Giá (Xu)</th>
                                            <th className="p-4 text-right">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {filteredResources.map(res => (
                                            <tr key={res.id} className="hover:bg-slate-50 transition-colors group">
                                                <td className="p-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-black">{(res.subject || 'M').charAt(0)}</div>
                                                        <div className="max-w-[250px]">
                                                            <h4 className="text-[13px] font-bold text-slate-800 line-clamp-1">{res.title}</h4>
                                                            <p className="text-[10px] text-slate-400 font-bold flex items-center gap-1"><Users size={12}/> {res.userName || 'Ban chuyên môn'}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase tracking-wider ${res.category === 'document' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                                                        {RESOURCE_CATEGORIES.find(c=>c.id === res.category)?.label || 'Học liệu'}
                                                    </span>
                                                </td>
                                                <td className="p-4">
                                                    <div className="text-[10px] font-bold text-slate-500 uppercase">
                                                        <p className="text-blue-600 font-black">{SUBJECTS.find(s=>s.id===res.subject)?.name || res.subject}</p>
                                                        <p>Lớp {res.grade} • {res.series === 'Ket Noi' ? 'Kết nối' : 'Cánh diều'}</p>
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    <p className="text-[10px] font-bold text-slate-400 line-clamp-2 max-w-[200px] italic">{res.chapter || 'Chưa phân chương'}</p>
                                                </td>
                                                <td className="p-4 font-black text-rose-600">{res.price?.toLocaleString() || 0} Xu</td>
                                                <td className="p-4 text-right">
                                                    <div className="flex justify-end gap-1">
                                                        <button onClick={() => setEditingResource(res)} className="p-2.5 text-blue-600 hover:bg-blue-50 rounded-xl transition-all" title="Chuyển mục / Sửa giá"><Edit2 size={18}/></button>
                                                        <button onClick={() => { if(confirm("Xóa học liệu?")) db.doc(`artifacts/${(res as any)._appSource || APP_ID}/public/data/${(res as any)._collection || 'math_resources_v2'}/${res.id}`).delete(); fetchData(); }} className="p-2.5 text-rose-600 hover:bg-rose-50 rounded-xl"><Trash2 size={18}/></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {currentTab === 'vips' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {vipPackages.map(pkg => (
                                    <div key={pkg.id} className="bg-slate-50 p-6 rounded-[32px] border-2 border-slate-100 hover:border-blue-400 transition-all group">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="bg-blue-600 p-3 rounded-2xl text-white shadow-lg shadow-blue-500/20"><Crown size={24}/></div>
                                            <button onClick={() => setEditingVip(pkg)} className="p-2 bg-white text-blue-600 rounded-xl shadow-sm border border-slate-100 hover:bg-blue-600 hover:text-white transition-all"><Edit2 size={18}/></button>
                                        </div>
                                        <h3 className="text-lg font-black text-slate-900 mb-1">{pkg.name}</h3>
                                        <p className="text-2xl font-black text-blue-600 mb-4">{pkg.price.toLocaleString()}đ</p>
                                        <div className="space-y-2 border-t border-slate-100 pt-4">
                                            <div className="flex justify-between text-[11px] font-bold text-slate-500 uppercase"><span>Giao bài:</span> <span>{pkg.assignmentQuota} lượt</span></div>
                                            <div className="flex justify-between text-[11px] font-bold text-slate-500 uppercase"><span>Tạo lớp:</span> <span>{pkg.classQuota || 0} lớp</span></div>
                                            <div className="flex justify-between text-[11px] font-bold text-slate-500 uppercase"><span>App/Game:</span> <span>{pkg.appQuota} lượt</span></div>
                                            <div className="flex justify-between text-[11px] font-bold text-slate-500 uppercase"><span>Làm bài:</span> <span className="text-blue-600">{pkg.attemptQuota || 0} lượt</span></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {currentTab === 'games' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {allGames.map(game => (
                                    <div key={game.id} className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 flex flex-col items-center text-center group">
                                        <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-blue-600 mb-4"><Smartphone size={32}/></div>
                                        <h4 className="font-bold text-slate-800 text-sm mb-2 h-10 line-clamp-2">{game.title}</h4>
                                        <p className="text-rose-600 font-black text-lg mb-4">{game.price.toLocaleString()} Xu</p>
                                        <div className="flex gap-2 w-full">
                                            <button onClick={() => setEditingGame(game)} className="flex-1 bg-white text-blue-600 py-2.5 rounded-xl text-[11px] font-bold border border-slate-100">Sửa</button>
                                            <button onClick={() => {if(confirm("Xóa App này?")) db.doc(`artifacts/${(game as any)._appSource || APP_ID}/public/data/math_games/${game.id}`).delete(); fetchData();}} className="p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl"><Trash2 size={18}/></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {currentTab === 'config' && (
                            <div className="max-w-2xl mx-auto space-y-8 py-8 w-full">
                                <div className="space-y-6">
                                    <div className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 space-y-4 shadow-sm">
                                        <div className="flex items-center gap-3 text-blue-600 mb-4"><Settings size={20}/><h3 className="font-black text-sm uppercase">Cấu hình hệ thống</h3></div>
                                        
                                        <div className="space-y-1 mb-6">
                                            <label className="text-[11px] font-black text-slate-400 uppercase ml-2">Năm học hệ thống</label>
                                            <select className="w-full bg-white border-2 border-slate-100 p-4 rounded-2xl text-[14px] font-bold outline-none focus:border-blue-400" value={systemYear} onChange={e => setSystemYear(e.target.value)}>
                                                {[`2024 - 2025`, `2025 - 2026`, `2026 - 2027`].map(y => <option key={y} value={y}>{y}</option>)}
                                            </select>
                                        </div>

                                        {/* Quản lý danh sách Link Hướng dẫn */}
                                        <div className="space-y-4 border-t border-slate-100 pt-6 pb-2">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3 text-indigo-600">
                                                    <BookOpen size={18}/>
                                                    <h3 className="font-black text-[11px] uppercase tracking-wider">Danh sách link hướng dẫn (Nhiều link)</h3>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setGuideLinksList([...guideLinksList, { title: '', url: '' }])}
                                                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 shadow-sm cursor-pointer"
                                                >
                                                    <PlusCircle size={12} /> Thêm link
                                                </button>
                                            </div>

                                            {guideLinksList.length === 0 ? (
                                                <div className="text-[12px] font-bold text-slate-400 text-center py-6 bg-slate-100/50 rounded-2xl border border-dashed border-slate-200">
                                                    Chưa cấu hình nhiều link hướng dẫn. Người dùng sẽ sử dụng link hướng dẫn mặc định ở dưới.
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {guideLinksList.map((g, index) => (
                                                        <div key={index} className="flex gap-2 items-center bg-white border border-slate-200 p-3 rounded-2xl shadow-sm">
                                                             <div className="flex-1 space-y-2">
                                                                 <input
                                                                     type="text"
                                                                     className="w-full bg-slate-50 border border-slate-100 p-2.5 rounded-xl text-[12px] font-bold text-slate-800 outline-none focus:border-indigo-400 focus:bg-white transition-all"
                                                                     placeholder="Tên hướng dẫn (ví dụ: HDSD Học liệu, HDSD Tạo Đề...)"
                                                                     value={g.title}
                                                                     onChange={(e) => {
                                                                         const updated = [...guideLinksList];
                                                                         updated[index].title = e.target.value;
                                                                         setGuideLinksList(updated);
                                                                     }}
                                                                 />
                                                                 <input
                                                                     type="url"
                                                                     className="w-full bg-slate-50 border border-slate-100 p-2.5 rounded-xl text-[12px] font-bold text-slate-800 outline-none focus:border-indigo-400 focus:bg-white transition-all"
                                                                     placeholder="Đường dẫn liên kết (https://...)"
                                                                     value={g.url}
                                                                     onChange={(e) => {
                                                                         const updated = [...guideLinksList];
                                                                         updated[index].url = e.target.value;
                                                                         setGuideLinksList(updated);
                                                                     }}
                                                                 />
                                                             </div>
                                                             <button
                                                                 type="button"
                                                                 onClick={() => {
                                                                     const updated = guideLinksList.filter((_, idx) => idx !== index);
                                                                     setGuideLinksList(updated);
                                                                 }}
                                                                 className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-xl transition-all cursor-pointer"
                                                             >
                                                                 <Trash2 size={16} />
                                                             </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-4 border-t border-slate-100 pt-6">
                                            <div className="flex items-center gap-3 text-indigo-600 mb-2"><Link size={18}/><h3 className="font-black text-[11px] uppercase tracking-wider">Liên kết hệ thống (SSO)</h3></div>
                                            {Object.entries(configLinks).filter(([key]) => !['zaloLink', 'guideLink', 'marqueeText', 'marqueeSpeed', 'marqueeEnabled'].includes(key)).map(([key, value]) => {
                                                const getLinkLabel = (k: string) => {
                                                    switch(k) {
                                                        case 'createExamLink': return 'Tạo đề';
                                                        case 'thcsLink': return 'THCS';
                                                        case 'primaryLink': return 'Tiểu học';
                                                        case 'learningRepoLink': return 'Kho học liệu số';
                                                        case 'smartRepoLink': return 'Kho Smart';
                                                        case 'elearningLink': return 'Elearning';
                                                        case 'conductLink': return 'Nề nếp';
                                                        case 'guideLink': return 'Hướng dẫn';
                                                        case 'zaloLink': return 'Nhóm Zalo';
                                                         case 'smartExamLink': return 'Smart Exam';
                                                         case 'edubankProLink': return 'Edubank Pro';
                                                         case 'quizAiLink': return 'Quiz AI';
                                                         case 'liveTestLink': return 'Kiểm tra Live';
                                                        default: return k;
                                                    }
                                                };
                                                return (
                                                    <div key={key} className="space-y-1">
                                                        <label className="text-[11px] font-black text-slate-400 uppercase ml-2">{getLinkLabel(key)}</label>
                                                        <input type="url" className="w-full bg-white border-2 border-slate-100 p-4 rounded-2xl text-[14px] font-bold outline-none focus:border-indigo-400 transition-all" value={value} onChange={e => setConfigLinks({...configLinks, [key]: e.target.value})} placeholder="https://..." />
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Cấu hình Dòng chữ chạy thông báo */}
                                        <div className="space-y-4 border-t border-slate-100 pt-6">
                                            <div className="flex items-center gap-3 text-amber-600 mb-2">
                                                <Bell size={18} className="animate-bounce" />
                                                <h3 className="font-black text-[11px] uppercase tracking-wider">Cấu hình dòng chữ chạy thông báo</h3>
                                            </div>

                                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                                <div className="flex flex-col">
                                                    <span className="text-[13px] font-bold text-slate-700">Trạng thái dòng chữ chạy</span>
                                                    <span className="text-[11px] text-slate-400">Hiển thị hoặc ẩn dòng thông báo chữ chạy ở đầu trang</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button 
                                                        type="button" 
                                                        onClick={() => setConfigLinks({...configLinks, marqueeEnabled: !configLinks.marqueeEnabled})}
                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${configLinks.marqueeEnabled ? 'bg-amber-500' : 'bg-slate-300'}`}
                                                    >
                                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${configLinks.marqueeEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                                    </button>
                                                    <span className="text-[12px] font-bold text-slate-600 w-16">{configLinks.marqueeEnabled ? 'Đang bật' : 'Đang tắt'}</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between p-4 bg-amber-50/60 rounded-2xl border border-amber-200/60">
                                                <div className="flex flex-col">
                                                    <span className="text-[13px] font-bold text-slate-800">Tự động đánh giá 5 sao cho tài khoản mới</span>
                                                    <span className="text-[11px] text-slate-500">Tự động nhận xét tốt và đánh giá 5 sao khi người dùng mới truy cập/đăng ký</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button 
                                                        type="button" 
                                                        onClick={() => setConfigLinks({...configLinks, autoRatingEnabled: !configLinks.autoRatingEnabled})}
                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${configLinks.autoRatingEnabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
                                                    >
                                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${configLinks.autoRatingEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                                    </button>
                                                    <span className="text-[12px] font-bold text-slate-700 w-16">{configLinks.autoRatingEnabled ? 'Đang bật' : 'Đang tắt'}</span>
                                                </div>
                                            </div>
                                            
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-black text-slate-400 uppercase ml-2">Nội dung thông báo chữ chạy</label>
                                                <textarea 
                                                    className="w-full bg-white border-2 border-slate-100 p-4 rounded-2xl text-[14px] font-bold outline-none focus:border-amber-400 transition-all h-20 resize-none" 
                                                    value={configLinks.marqueeText || ''} 
                                                    onChange={e => setConfigLinks({...configLinks, marqueeText: e.target.value})} 
                                                    placeholder="Nhập nội dung thông báo để hiển thị chạy chữ cho tất cả mọi người... (Bỏ trống nếu không muốn hiển thị)" 
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label className="text-[11px] font-black text-slate-400 uppercase ml-2">Tốc độ chữ chạy</label>
                                                <select 
                                                    className="w-full bg-white border-2 border-slate-100 p-4 rounded-2xl text-[14px] font-bold outline-none focus:border-amber-400 transition-all" 
                                                    value={configLinks.marqueeSpeed || 'slow'} 
                                                    onChange={e => setConfigLinks({...configLinks, marqueeSpeed: e.target.value})}
                                                >
                                                    <option value="slow">Chậm (Mặc định)</option>
                                                    <option value="normal">Vừa</option>
                                                    <option value="fast">Nhanh</option>
                                                </select>
                                            </div>
                                        </div>

                                        {/* Quản lý Thông báo hệ thống */}
                                        <div className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 space-y-4 shadow-sm">
                                            <div className="flex items-center gap-3 text-rose-600 mb-4">
                                                <ShieldAlert size={20}/>
                                                <h3 className="font-black text-sm uppercase">Đăng thông báo & Tin tức hệ thống</h3>
                                            </div>
                                            
                                            <form onSubmit={handleAddAnnouncement} className="space-y-4">
                                                <div className="space-y-1">
                                                    <label className="text-[11px] font-black text-slate-400 uppercase ml-2">Tiêu đề thông báo</label>
                                                    <input 
                                                        type="text" 
                                                        className="w-full bg-white border-2 border-slate-100 p-4 rounded-2xl text-[14px] font-bold outline-none focus:border-rose-400 transition-all" 
                                                        value={annTitle} 
                                                        onChange={e => setAnnTitle(e.target.value)} 
                                                        placeholder="Nhập tiêu đề thông báo..." 
                                                    />
                                                </div>

                                                <div className="space-y-1">
                                                    <label className="text-[11px] font-black text-slate-400 uppercase ml-2">Nội dung thông báo</label>
                                                    <textarea 
                                                        className="w-full bg-white border-2 border-slate-100 p-4 rounded-2xl text-[14px] font-bold outline-none focus:border-rose-400 transition-all h-28 resize-none" 
                                                        value={annContent} 
                                                        onChange={e => setAnnContent(e.target.value)} 
                                                        placeholder="Nhập chi tiết nội dung thông báo cho các thành viên đọc..." 
                                                    />
                                                </div>

                                                <div className="flex items-center gap-2 pl-2">
                                                    <input 
                                                        type="checkbox" 
                                                        id="annImportant" 
                                                        className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 w-4 h-4" 
                                                        checked={annImportant} 
                                                        onChange={e => setAnnImportant(e.target.checked)} 
                                                    />
                                                    <label htmlFor="annImportant" className="text-[12px] font-bold text-slate-600 cursor-pointer select-none">
                                                        Đánh dấu là Tin khẩn cấp / Quan trọng (Sẽ hiển thị nhãn màu đỏ)
                                                    </label>
                                                </div>

                                                <button 
                                                    type="submit" 
                                                    disabled={isLoading} 
                                                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-wider py-4 rounded-2xl text-[13px] shadow-lg shadow-rose-600/10 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                                >
                                                    {isLoading ? <Loader2 className="animate-spin" size={16}/> : <PlusCircle size={16}/>} Đăng thông báo mới
                                                </button>
                                            </form>

                                            {/* Lịch sử đã đăng */}
                                            <div className="space-y-3 border-t border-slate-100 pt-6">
                                                <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-1">Lịch sử thông báo đã đăng ({announcements.length})</h4>
                                                
                                                <div className="max-h-64 overflow-y-auto pr-1 flex flex-col gap-3 no-scrollbar">
                                                    {announcements.length === 0 ? (
                                                        <div className="text-[12px] font-bold text-slate-400 text-center py-6 bg-white rounded-2xl border border-dashed border-slate-200">
                                                            Chưa đăng thông báo nào từ hệ thống.
                                                        </div>
                                                    ) : (
                                                        announcements.map((ann) => (
                                                            <div key={ann.id} className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm space-y-2 relative">
                                                                <div className="flex justify-between items-start gap-3">
                                                                    <div className="space-y-1">
                                                                        <div className="flex items-center gap-2 flex-wrap">
                                                                            {ann.important && (
                                                                                <span className="bg-rose-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                                                                                    Quan trọng
                                                                                </span>
                                                                            )}
                                                                            <span className="text-[10px] font-bold text-slate-400">
                                                                                {ann.createdAt ? (ann.createdAt.seconds ? new Date(ann.createdAt.seconds * 1000).toLocaleString('vi-VN') : new Date(ann.createdAt).toLocaleString('vi-VN')) : 'Vừa xong'}
                                                                            </span>
                                                                        </div>
                                                                        <h5 className="font-bold text-[13px] text-slate-800 leading-snug">{ann.title}</h5>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteAnnouncement(ann.id)}
                                                                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-lg transition-all cursor-pointer"
                                                                        title="Xóa thông báo"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </div>
                                                                <p className="text-[12px] font-medium text-slate-500 line-clamp-2">{ann.content}</p>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <button onClick={handleSaveGlobalConfig} disabled={isLoading} className="w-full bg-slate-900 text-white py-5 rounded-[24px] font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-3 hover:bg-black transition-all disabled:opacity-50 cursor-pointer">
                                        {isLoading ? <Loader2 className="animate-spin" size={20}/> : <Save size={20}/>} Lưu cấu hình hệ thống
                                    </button>
                                </div>
                            </div>
                        )}
                        </>
                    )}
                </div>
            </div>

            {/* Modal Chỉnh sửa Thành viên */}
            <Modal isOpen={!!editingUser} onClose={() => setEditingUser(null)} title="Hồ sơ & Phân quyền Thành viên">
                {editingUser && (
                    <div className="space-y-6">
                        <div className="bg-slate-50 p-5 rounded-[28px] border border-slate-200 space-y-4">
                                                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><UserCog size={14}/> Thông tin cơ bản</h4>
                                                            <div className="space-y-4">
                                                                <div>
                                                                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1 block">Họ và tên</label>
                                                                    <input type="text" className="w-full border-2 border-slate-100 p-4 rounded-2xl font-bold bg-white focus:border-blue-400" value={editingUser.name} onChange={e => setEditingUser({...editingUser, name: e.target.value})} />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1 block">Số điện thoại</label>
                                                                    <div className="relative">
                                                                        <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18}/>
                                                                        <input type="text" className="w-full border-2 border-slate-100 p-4 pl-12 rounded-2xl font-bold bg-white focus:border-blue-400" value={editingUser.phone || ''} onChange={e => setEditingUser({...editingUser, phone: e.target.value})} placeholder="Nhập số điện thoại..." />
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1 block">Trường học / Cơ sở</label>
                                                                    <div className="relative">
                                                                        <School className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18}/>
                                                                        <input type="text" className="w-full border-2 border-slate-100 p-4 pl-12 rounded-2xl font-bold bg-white focus:border-blue-400" value={editingUser.school} onChange={e => setEditingUser({...editingUser, school: e.target.value})} placeholder="Nhập tên trường học..." />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                        <div className="bg-blue-50/50 p-5 rounded-[28px] border border-blue-100 space-y-4">
                            <h4 className="text-[11px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2"><Crown size={14}/> Tài chính & Đặc quyền VIP</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1 block">Số dư (Xu)</label>
                                    <input type="number" className="w-full border-2 border-blue-100 p-4 rounded-2xl font-black text-amber-600 bg-white" value={editingUser.balance} onChange={e => setEditingUser({...editingUser, balance: Number(e.target.value)})} />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1 block">Cấp bậc</label>
                                    <select className="w-full border-2 border-blue-100 p-4 rounded-2xl font-bold bg-white" value={editingUser.tier} onChange={e => setEditingUser({...editingUser, tier: e.target.value as any})}>
                                        {TIERS_MAP.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                                    </select>
                                </div>
                                <div className="col-span-2">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1 block">Ngày hết hạn VIP</label>
                                    <input type="date" className="w-full border-2 border-blue-100 p-4 rounded-2xl font-bold bg-white" value={formatDateForInput(editingUser.subscriptionEnd)} onChange={e => setEditingUser({...editingUser, subscriptionEnd: e.target.value})} />
                                </div>
                            </div>
                        </div>

                        <div className="bg-emerald-50/50 p-5 rounded-[28px] border border-emerald-100 space-y-4">
                            <h4 className="text-[11px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-2"><ShieldCheck size={14}/> Cấp quyền Thêm tài nguyên</h4>
                            <div className="space-y-3">
                                <label className="flex items-center gap-2.5 bg-white border border-slate-200 p-3 rounded-2xl cursor-pointer select-none">
                                    <input 
                                        type="checkbox" 
                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4" 
                                        checked={!!editingUser.canAddResources} 
                                        onChange={e => setEditingUser({...editingUser, canAddResources: e.target.checked})} 
                                    />
                                    <div>
                                        <p className="text-[12px] font-bold text-slate-800">Cho phép thêm học liệu</p>
                                        <p className="text-[10px] text-slate-400">Giáo viên, học sinh có quyền thêm bài giảng, giáo án, đề thi trong Học liệu</p>
                                    </div>
                                </label>

                                <label className="flex items-center gap-2.5 bg-white border border-slate-200 p-3 rounded-2xl cursor-pointer select-none">
                                    <input 
                                        type="checkbox" 
                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4" 
                                        checked={!!editingUser.canAddFolders} 
                                        onChange={e => setEditingUser({...editingUser, canAddFolders: e.target.checked})} 
                                    />
                                    <div>
                                        <p className="text-[12px] font-bold text-slate-800">Cho phép thêm thư mục riêng</p>
                                        <p className="text-[10px] text-slate-400">Giáo viên, học sinh có quyền tạo chương bài / thư mục riêng trong Học liệu</p>
                                    </div>
                                </label>

                                <label className="flex items-center gap-2.5 bg-white border border-slate-200 p-3 rounded-2xl cursor-pointer select-none">
                                    <input 
                                        type="checkbox" 
                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4" 
                                        checked={!!editingUser.canAddMockTests} 
                                        onChange={e => setEditingUser({...editingUser, canAddMockTests: e.target.checked})} 
                                    />
                                    <div>
                                        <p className="text-[12px] font-bold text-slate-800">Cho phép thêm đề thi thử</p>
                                        <p className="text-[10px] text-slate-400">Giáo viên, học sinh có quyền thêm đề thi mới trong mục Thi thử</p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <button onClick={handleUpdateUser} className="w-full bg-blue-600 text-white py-5 rounded-[24px] font-black shadow-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2"><Save size={18}/> Lưu tất cả thay đổi</button>
                    </div>
                )}
            </Modal>

            {/* Modal Chỉnh sửa Học liệu */}
            <Modal isOpen={!!editingResource} onClose={() => setEditingResource(null)} title="Điều chỉnh & Chuyển mục Học liệu">
                {editingResource && (
                    <div className="space-y-6">
                        <div className="bg-slate-50 p-5 rounded-[28px] border border-slate-200">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Tiêu đề học liệu</label>
                            <input type="text" className="w-full border-2 border-slate-100 p-4 rounded-2xl font-bold bg-white" value={editingResource.title} onChange={e => setEditingResource({...editingResource, title: e.target.value})} />
                        </div>

                        <div className="bg-amber-50/50 p-5 rounded-[28px] border border-amber-100 space-y-4">
                            <h4 className="text-[11px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-2"><Coins size={14}/> Định giá & Phân loại</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Giá bán (Xu)</label>
                                    <input type="number" className="w-full border-2 border-amber-100 p-4 rounded-2xl font-black text-rose-600 bg-white" value={editingResource.price} onChange={e => setEditingResource({...editingResource, price: Number(e.target.value)})} />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Loại hình</label>
                                    <select className="w-full border-2 border-amber-100 p-4 rounded-2xl font-bold bg-white" value={editingResource.category} onChange={e => setEditingResource({...editingResource, category: e.target.value as any})}>
                                        {RESOURCE_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                                    </select>
                                </div>
                            </div>
                        </div>

                        <button onClick={handleUpdateResource} className="w-full bg-blue-600 text-white py-5 rounded-[24px] font-black shadow-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2"><Save size={20}/> Lưu thay đổi học liệu</button>
                    </div>
                )}
            </Modal>

            {/* Modal Gói VIP */}
            <Modal isOpen={!!editingVip} onClose={() => setEditingVip(null)} title="Cấu hình Gói VIP & Hạn mức">
                {editingVip && (
                    <div className="space-y-6">
                        <div className="bg-slate-50 p-4 rounded-[20px] space-y-4 border border-slate-100">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Tên gói dịch vụ</label>
                                    <input type="text" className="w-full border-2 border-slate-100 p-3 rounded-xl bg-white font-bold" value={editingVip.name} onChange={e => setEditingVip({...editingVip, name: e.target.value})} />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Giá niêm yết (đ)</label>
                                    <input type="number" className="w-full border-2 border-slate-100 p-3 rounded-xl bg-white font-black text-blue-600" value={editingVip.price} onChange={e => setEditingVip({...editingVip, price: Number(e.target.value)})} />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Thời hạn (ngày)</label>
                                    <input type="number" className="w-full border-2 border-slate-100 p-3 rounded-xl bg-white font-bold" value={editingVip.durationDays} onChange={e => setEditingVip({...editingVip, durationDays: Number(e.target.value)})} />
                                </div>
                            </div>
                        </div>

                        <div className="bg-blue-50/50 p-4 rounded-[20px] space-y-4 border border-blue-100">
                            <h4 className="text-[10px] font-black text-blue-500 uppercase flex items-center gap-1"><Layers size={14}/> Thiết lập hạn mức (Quotas)</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1"><ClipboardCheck size={12}/> Giao bài (lượt)</label>
                                    <input type="number" className="w-full border-2 border-blue-100 p-3 rounded-xl bg-white font-bold" value={editingVip.assignmentQuota || 0} onChange={e => setEditingVip({...editingVip, assignmentQuota: Number(e.target.value)})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1"><Edit3 size={12}/> Làm bài (lượt)</label>
                                    <input type="number" className="w-full border-2 border-blue-100 p-3 rounded-xl bg-white font-bold" value={editingVip.attemptQuota || 0} onChange={e => setEditingVip({...editingVip, attemptQuota: Number(e.target.value)})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1"><LayoutGrid size={12}/> Tạo lớp học (lớp)</label>
                                    <input type="number" className="w-full border-2 border-blue-100 p-3 rounded-xl bg-white font-bold" value={editingVip.classQuota || 0} onChange={e => setEditingVip({...editingVip, classQuota: Number(e.target.value)})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1"><AppWindow size={12}/> Tải App/Game (lượt)</label>
                                    <input type="number" className="w-full border-2 border-blue-100 p-3 rounded-xl bg-white font-bold" value={editingVip.appQuota || 0} onChange={e => setEditingVip({...editingVip, appQuota: Number(e.target.value)})} />
                                </div>
                            </div>
                        </div>

                        <button onClick={handleUpdateVip} className="w-full bg-blue-600 text-white py-5 rounded-[24px] font-black shadow-lg hover:bg-blue-700 transition-all flex items-center justify-center gap-2"><Save size={20}/> Lưu tất cả cấu hình VIP</button>
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!editingGame} onClose={() => setEditingGame(null)} title="Cấu hình Game & App">
                {editingGame && (
                    <div className="space-y-5">
                        <div>
                            <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Tên ứng dụng</label>
                            <input type="text" className="w-full border-2 border-slate-100 p-4 rounded-2xl font-bold bg-slate-50" value={editingGame.title} onChange={e => setEditingGame({...editingGame, title: e.target.value})} />
                        </div>
                        <div>
                            <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Link ứng dụng (URL)</label>
                            <input type="url" className="w-full border-2 border-slate-100 p-4 rounded-2xl font-bold bg-slate-50" value={editingGame.url} onChange={e => setEditingGame({...editingGame, url: e.target.value})} />
                        </div>
                        <div>
                            <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Giá bán (Xu)</label>
                            <input type="number" className="w-full border-2 border-slate-100 p-4 rounded-2xl font-black text-rose-600 bg-slate-50" value={editingGame.price} onChange={e => setEditingGame({...editingGame, price: Number(e.target.value)})} />
                        </div>
                        <button onClick={handleUpdateGame} className="w-full bg-blue-600 text-white py-5 rounded-[24px] font-black shadow-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2"><Save size={20}/> Lưu thay đổi App</button>
                    </div>
                )}
            </Modal>
        </div>
    );
};
