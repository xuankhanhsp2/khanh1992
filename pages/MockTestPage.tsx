import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, SUBJECTS, LEGACY_APP_IDS, POTENTIAL_COLLECTIONS } from '../constants';
import { UserProfile, ClassData } from '../types';
import { FileText, Search, ArrowLeft, Plus, X, Calendar, Loader2, Coins, Save, Trash2, Edit3, ClipboardCopy, FileCheck, Eye, Users, ChevronRight, CheckCircle2, UserCheck } from 'lucide-react';
import { Modal } from '../components/Modal';

interface MockTest {
    id: string;
    title: string;
    embedUrl: string;
    sheetUrl?: string;
    price: number;
    grade: string;
    subject: string;
    level: 'tiu_hoc' | 'thcs' | 'thpt';
    schoolYear: string;
    userId: string;
    userName: string;
    school: string;
    createdAt: any;
}

interface Props {
    user: UserProfile;
    systemYear: string;
}

export const MockTestPage: React.FC<Props> = ({ user, systemYear }) => {
    const [level, setLevel] = useState<'tiu_hoc' | 'thcs' | 'thpt'>('thpt');
    const [subject, setSubject] = useState('Toan');
    const [grade, setGrade] = useState('12');
    const [tests, setTests] = useState<MockTest[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    
    // Modals
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingTest, setEditingTest] = useState<MockTest | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form states
    const [newTitle, setNewTitle] = useState('');
    const [newEmbedUrl, setNewEmbedUrl] = useState('');
    const [newSheetUrl, setNewSheetUrl] = useState('');
    const [newPrice, setNewPrice] = useState(0);

    // Assign modal states
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [testToAssign, setTestToAssign] = useState<MockTest | null>(null);
    const [myClasses, setMyClasses] = useState<ClassData[]>([]);
    const [selectedClassForAssign, setSelectedClassForAssign] = useState<ClassData | null>(null);
    const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
    const [classStudentProfiles, setClassStudentProfiles] = useState<UserProfile[]>([]);
    const [isLoadingProfiles, setIsLoadingProfiles] = useState(false);

    const isTeacherOrAdmin = user.role === 'teacher' || user.role === 'admin';
    const isAdmin = user.role === 'admin';
    const canAddMockTests = user.role === 'admin' || !!user.canAddMockTests;

    const availableYears = useMemo(() => {
        const yearsSet = new Set<string>();
        const baseYear = 2025;
        yearsSet.add(`${baseYear - 1} - ${baseYear}`);
        yearsSet.add(`${baseYear} - ${baseYear + 1}`);
        yearsSet.add(`${baseYear + 1} - ${baseYear + 2}`);
        tests.forEach(t => {
            if (t.schoolYear && t.schoolYear.trim()) {
                yearsSet.add(t.schoolYear.trim());
            }
        });
        return Array.from(yearsSet).sort().reverse();
    }, [tests]);

    const [selectedFilterYear, setSelectedFilterYear] = useState(systemYear);

    useEffect(() => { setSelectedFilterYear(systemYear); }, [systemYear]);

    // Grades configuration per level
    const gradesForLevel = useMemo(() => {
        if (level === 'tiu_hoc') return ['1', '2', '3', '4', '5'];
        if (level === 'thcs') return ['6', '7', '8', '9'];
        return ['10', '11', '12'];
    }, [level]);

    // Ensure grade is valid when level changes
    useEffect(() => {
        if (!gradesForLevel.includes(grade)) {
            setGrade(gradesForLevel[0]);
        }
    }, [level, gradesForLevel, grade]);

    // Fetch tests
    const fetchTests = useCallback(async () => {
        setIsLoading(true);
        try {
            db.collection(`artifacts/${APP_ID}/public/data/mock_tests`)
                .onSnapshot(snap => {
                    const list = snap.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    } as MockTest));
                    setTests(list);
                });
        } catch (error) {
            console.error("Error loading mock tests:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchTests();
    }, [fetchTests]);

    // Fetch teacher's classes for assignment
    useEffect(() => {
        if (isTeacherOrAdmin) {
            const query = user.role === 'admin' 
                ? db.collection(`artifacts/${APP_ID}/public/data/classes`) 
                : db.collection(`artifacts/${APP_ID}/public/data/classes`).where('teacherId', '==', user.uid);
            query.onSnapshot(snap => { 
                setMyClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassData))); 
            });
        }
    }, [user, isTeacherOrAdmin]);

    // Save or update mock test
    const handleSaveTest = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim() || !newEmbedUrl.trim()) {
            alert("Vui lòng nhập đầy đủ thông tin!");
            return;
        }

        setIsSubmitting(true);
        try {
            const docData = {
                title: newTitle,
                embedUrl: newEmbedUrl,
                sheetUrl: newSheetUrl,
                price: Number(newPrice),
                subject,
                grade,
                level,
                schoolYear: systemYear,
                userId: user.uid,
                userName: user.name,
                school: user.school || 'THPT Ba Sơn',
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };

            if (editingTest) {
                await db.doc(`artifacts/${APP_ID}/public/data/mock_tests/${editingTest.id}`).set(docData, { merge: true });
                alert("Đã cập nhật đề thi thử!");
            } else {
                await db.collection(`artifacts/${APP_ID}/public/data/mock_tests`).add({
                    ...docData,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                alert("Đã thêm đề thi thử thành công!");
            }
            setShowAddModal(false);
            setEditingTest(null);
        } catch (error) {
            alert("Lỗi: " + error);
        } finally {
            setIsSubmitting(false);
        }
    };

    // Delete test
    const handleDeleteTest = async (id: string) => {
        if (!confirm("Xác nhận xóa đề thi thử này?")) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/mock_tests/${id}`).delete();
            alert("Đã xóa đề thi thử!");
        } catch (error) {
            alert("Lỗi xóa: " + error);
        }
    };

    // Track student test attempt
    const handleTrackAttempt = async (test: MockTest) => {
        if (user.role !== 'student') return;
        try {
            await db.collection(`artifacts/${APP_ID}/public/data/resource_attempts`).add({
                userId: user.uid,
                userName: user.name,
                resourceId: test.id,
                resourceTitle: `[Thi thử] ${test.title}`,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (e) {
            console.error("Error tracking attempt:", e);
        }
    };

    const handleOpenTest = async (e: React.MouseEvent<HTMLAnchorElement>, test: MockTest) => {
        const isFreeUser = user.role === 'student' && (!user.tier || user.tier === 'free');
        if (isFreeUser) {
            const quota = user.quotaUsed || {};
            const mockTestsDone = quota.mockTestsDone || [];
            
            if (!mockTestsDone.includes(test.id) && mockTestsDone.length >= 20) {
                e.preventDefault();
                alert("Tài khoản miễn phí chỉ được thi tối đa 20 đề ở mục Thi thử. Vui lòng nâng cấp lên tài khoản VIP để tiếp tục thi thử không giới hạn!");
                return;
            }
            
            if (!mockTestsDone.includes(test.id)) {
                try {
                    const newTestsDone = [...mockTestsDone, test.id];
                    const userSource = user._appSource || APP_ID;
                    await db.doc(`artifacts/${userSource}/public/data/system_users/${user.uid}`).set({
                        quotaUsed: {
                            ...quota,
                            mockTestsDone: newTestsDone
                        }
                    }, { merge: true });
                } catch (err) {
                    console.error("Error updating mock tests done:", err);
                }
            }
        }
        handleTrackAttempt(test);
    };

    // Assigning test logic
    const fetchClassProfiles = async (studentIds: string[]) => {
        setIsLoadingProfiles(true);
        const profiles: UserProfile[] = [];
        const aids = Array.from(new Set([APP_ID, ...LEGACY_APP_IDS]));
        
        for (const sid of studentIds) {
            let found = false;
            for (const aid of aids) {
                const snap = await db.doc(`artifacts/${aid}/public/data/system_users/${sid}`).get();
                if (snap.exists) {
                    profiles.push({ uid: sid, ...snap.data() } as UserProfile);
                    found = true;
                    break;
                }
            }
            if (!found) {
                profiles.push({ uid: sid, name: `HS ${sid.substring(0, 5)}...` } as any);
            }
        }
        setClassStudentProfiles(profiles);
        setIsLoadingProfiles(false);
    };

    const handleAssignToTarget = async () => {
        if (!testToAssign || !selectedClassForAssign) return;
        const targets = selectedStudents.length > 0 ? selectedStudents : selectedClassForAssign.students;
        
        if (targets.length === 0) {
            alert("Vui lòng chọn học sinh để giao bài!");
            return;
        }

        try {
            const batch = db.batch();
            targets.forEach(sid => {
                const ref = db.collection(`artifacts/${APP_ID}/public/data/assignments`).doc();
                batch.set(ref, {
                    classId: selectedClassForAssign.id,
                    className: selectedClassForAssign.name,
                    studentId: sid,
                    resourceId: testToAssign.id,
                    resourceTitle: `[Thi thử] ${testToAssign.title}`,
                    teacherId: user.uid,
                    teacherName: user.name,
                    assignedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    status: 'active'
                });
            });
            await batch.commit();
            alert(`Đã giao đề thi thử thành công cho ${targets.length === selectedClassForAssign.students.length ? 'Cả lớp' : targets.length + ' học sinh'}!`);
            handleCloseAssign();
        } catch (e) { alert("Lỗi: " + e); }
    };

    const handleCloseAssign = () => {
        setShowAssignModal(false);
        setTestToAssign(null);
        setSelectedClassForAssign(null);
        setSelectedStudents([]);
    };

    const toggleStudentSelection = (uid: string) => {
        setSelectedStudents(prev => prev.includes(uid) ? prev.filter(i => i !== uid) : [...prev, uid]);
    };

    const openAddModal = () => {
        setEditingTest(null);
        setNewTitle('');
        setNewEmbedUrl('');
        setNewSheetUrl('');
        setNewPrice(0);
        setShowAddModal(true);
    };

    const openEditModal = (test: MockTest) => {
        setEditingTest(test);
        setNewTitle(test.title);
        setNewEmbedUrl(test.embedUrl);
        setNewSheetUrl(test.sheetUrl || '');
        setNewPrice(test.price);
        setShowAddModal(true);
    };

    const handleCopyLink = (link: string) => {
        if (!link) { alert("Không có liên kết để sao chép!"); return; }
        navigator.clipboard.writeText(link);
        alert("Đã sao chép liên kết đề thi thử!");
    };

    const getUploaderName = (test: MockTest) => {
        if (test.userId === 'admin' || test.userId === 'system' || test.userName === 'Ban chuyên môn' || test.userName === 'Hệ thống') {
            return "Nông Xuân Khánh";
        }
        return test.userName || "Nông Xuân Khánh";
    };

    const formatDate = (timestamp: any) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('vi-VN');
    };

    // Filter tests list
    const filteredList = useMemo(() => {
        return tests.filter(t => {
            if (t.subject !== subject) return false;
            if (t.grade !== grade) return false;
            if (t.level !== level) return false;
            if (searchQuery && !t.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
            if (selectedFilterYear !== 'all') {
                const normSelected = selectedFilterYear.replace(/\s+/g, '');
                const normTestYear = (t.schoolYear || '').replace(/\s+/g, '');
                if (normTestYear !== normSelected) return false;
            }
            return true;
        }).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    }, [tests, subject, grade, level, searchQuery, selectedFilterYear]);

    return (
        <div className="space-y-4 animate-fade-in pb-20">
            {/* Subjects Header Navigation */}
            <div className="bg-white p-1.5 rounded-xl shadow-sm border border-slate-200 overflow-x-auto no-scrollbar flex gap-1">
                {SUBJECTS.map(sub => (
                    <button 
                        key={sub.id} 
                        onClick={() => setSubject(sub.id)} 
                        className={`px-5 py-2.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${subject === sub.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        {sub.name}
                    </button>
                ))}
            </div>

            {/* Level and Grade and School Year Selector */}
            <div className="flex flex-col lg:flex-row gap-3">
                <div className="flex-1 flex flex-col md:flex-row gap-3">
                    {/* Level Selector */}
                    <div className="flex bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm overflow-hidden shrink-0">
                        {[
                            { id: 'tiu_hoc', label: 'Tiểu học' },
                            { id: 'thcs', label: 'THCS' },
                            { id: 'thpt', label: 'THPT' }
                        ].map(lvl => (
                            <button
                                key={lvl.id}
                                onClick={() => {
                                    setLevel(lvl.id as any);
                                }}
                                className={`px-4 py-2.5 rounded-lg text-[13px] font-bold transition-all ${level === lvl.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                            >
                                {lvl.label}
                            </button>
                        ))}
                    </div>

                    {/* Grade Selector */}
                    <div className="flex-1 flex bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        {gradesForLevel.map(g => (
                            <button
                                key={g}
                                onClick={() => setGrade(g)}
                                className={`flex-1 py-2.5 rounded-lg text-[13px] font-bold transition-all ${grade === g ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-600'}`}
                            >
                                Lớp {g}
                            </button>
                        ))}
                    </div>

                    {/* Year Selector */}
                    <div className="bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm flex items-center px-4 shrink-0 min-w-[160px]">
                        <Calendar size={16} className="text-blue-500 mr-2" />
                        <select 
                            className="bg-transparent w-full font-bold text-[13px] outline-none text-slate-600" 
                            value={selectedFilterYear} 
                            onChange={(e) => setSelectedFilterYear(e.target.value)}
                        >
                            {availableYears.map(y => <option key={y} value={y}>Năm {y}</option>)}
                            <option value="all">Tất cả năm</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Test list Container */}
            <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden min-h-[500px] flex flex-col">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                    <h2 className="text-[14px] font-black text-slate-900">
                        Danh sách đề thi thử: Môn {SUBJECTS.find(s => s.id === subject)?.name} - Lớp {grade}
                    </h2>
                    {canAddMockTests && (
                        <button 
                            onClick={openAddModal} 
                            className="bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 rounded-2xl font-bold text-[12px] flex items-center gap-2 shadow-lg transition-all"
                        >
                            <Plus size={18} /> Thêm đề thi thử
                        </button>
                    )}
                </div>

                <div className="p-6 flex-1 flex flex-col space-y-4">
                    {/* Search bar */}
                    <div className="relative">
                        <Search className="absolute left-4 top-3.5 text-slate-400" size={18} />
                        <input 
                            type="text" 
                            placeholder="Tìm kiếm đề thi thử..." 
                            className="w-full bg-slate-100/50 border border-slate-200 pl-12 pr-4 py-3.5 rounded-2xl text-[14px] font-bold outline-none" 
                            value={searchQuery} 
                            onChange={e => setSearchQuery(e.target.value)} 
                        />
                    </div>

                    {/* Tests display */}
                    {filteredList.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-300">
                            <FileText size={48} className="mb-4 opacity-20" />
                            <p className="text-sm font-bold uppercase tracking-widest">Chưa có đề thi thử nào trong mục này</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredList.map(test => {
                                const canManage = isAdmin || test.userId === user.uid;

                                return (
                                    <div 
                                        key={test.id} 
                                        className="p-4 bg-white border border-slate-100 rounded-2xl hover:border-blue-300 transition-all flex flex-col md:flex-row justify-between items-center gap-4 group shadow-sm relative overflow-hidden"
                                    >
                                        <div className="flex items-center gap-4 flex-1 min-w-0">
                                            <div className="w-11 h-11 bg-slate-100 text-blue-600 rounded-xl flex items-center justify-center font-black text-xs">
                                                {test.subject.charAt(0)}
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="text-[14px] font-bold text-slate-800 truncate leading-none mb-1.5">{test.title}</h4>
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                                    <p className="text-[11px] text-slate-500 font-bold flex items-center gap-1">
                                                        <Users size={12} className="text-slate-300" /> 
                                                        {getUploaderName(test)}
                                                    </p>
                                                    <p className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                                                        <Calendar size={12} className="text-slate-300" /> {formatDate(test.createdAt)}
                                                    </p>
                                                    <p className="text-[11px] text-slate-400 font-black uppercase tracking-widest">{test.school}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap justify-end gap-2 shrink-0">
                                            {isTeacherOrAdmin ? (
                                                <>
                                                    <a 
                                                        href={test.embedUrl} 
                                                        target="_blank" 
                                                        rel="noreferrer" 
                                                        onClick={() => handleTrackAttempt(test)} 
                                                        className="px-3 py-2 bg-slate-600 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-slate-700 transition-all"
                                                    >
                                                        <Eye size={14} /> Vào thi
                                                    </a>
                                                    <button 
                                                        onClick={() => { setTestToAssign(test); setShowAssignModal(true); }} 
                                                        className="px-3 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-indigo-700 transition-all"
                                                    >
                                                        <Users size={14} /> Giao đề
                                                    </button>
                                                    <button 
                                                        onClick={() => handleCopyLink(test.embedUrl)} 
                                                        className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-emerald-700 transition-all"
                                                        title="Sao chép link đề"
                                                    >
                                                        <ClipboardCopy size={14} /> Sao chép
                                                    </button>
                                                    {test.sheetUrl && (
                                                        <a 
                                                            href={test.sheetUrl} 
                                                            target="_blank" 
                                                            rel="noreferrer" 
                                                            className="px-3 py-2 bg-amber-500 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-amber-600 transition-all"
                                                        >
                                                            <FileCheck size={14} /> Kết quả
                                                        </a>
                                                    )}
                                                    {canManage && (
                                                        <>
                                                            <button 
                                                                onClick={() => openEditModal(test)} 
                                                                className="p-2 text-blue-600 bg-blue-50 border border-blue-100 rounded-xl hover:bg-blue-600 hover:text-white transition-all"
                                                            >
                                                                <Edit3 size={16} />
                                                            </button>
                                                            <button 
                                                                onClick={() => handleDeleteTest(test.id)} 
                                                                className="p-2 text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-600 hover:text-white transition-all"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="flex gap-2">
                                                    {test.sheetUrl && (
                                                        <a 
                                                            href={test.sheetUrl} 
                                                            target="_blank" 
                                                            rel="noreferrer" 
                                                            className="px-4 py-2.5 bg-amber-500 text-white rounded-xl text-[11px] font-bold shadow-md hover:scale-105 transition-all flex items-center gap-2"
                                                        >
                                                            <FileCheck size={14} /> Kết quả
                                                        </a>
                                                    )}
                                                    <a 
                                                        href={test.embedUrl} 
                                                        target="_blank" 
                                                        rel="noreferrer" 
                                                        onClick={(e) => handleOpenTest(e, test)} 
                                                        className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[11px] font-bold shadow-md hover:scale-105 transition-all flex items-center gap-2"
                                                    >
                                                        <Edit3 size={14} /> Vào thi
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Modal Thêm / Sửa Đề Thi Thử */}
            <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title={editingTest ? "Sửa đề thi thử" : "Thêm Đề thi thử mới"}>
                <form onSubmit={handleSaveTest} className="space-y-5">
                    <div className="space-y-4">
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Tiêu đề đề thi thử</label>
                            <input 
                                type="text" 
                                className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50 font-bold" 
                                placeholder="VD: Đề thi thử THPT Quốc Gia môn Toán lần 1..." 
                                value={newTitle} 
                                onChange={e => setNewTitle(e.target.value)} 
                                required 
                            />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Link đề thi (Embed/URL)</label>
                            <input 
                                type="url" 
                                className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50" 
                                placeholder="https://..." 
                                value={newEmbedUrl} 
                                onChange={e => setNewEmbedUrl(e.target.value)} 
                                required 
                            />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Link Kết quả/Đáp án (Tùy chọn)</label>
                            <input 
                                type="url" 
                                className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50" 
                                placeholder="Link Google Sheet, link biểu mẫu..." 
                                value={newSheetUrl} 
                                onChange={e => setNewSheetUrl(e.target.value)} 
                            />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Giá bán (Xu)</label>
                            <input 
                                type="number" 
                                className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50 font-black text-rose-600" 
                                value={newPrice} 
                                onChange={e => setNewPrice(Number(e.target.value))} 
                            />
                        </div>
                    </div>
                    <button 
                        type="submit" 
                        disabled={isSubmitting} 
                        className="w-full bg-blue-600 text-white py-5 rounded-[24px] font-black shadow-xl flex items-center justify-center gap-2 hover:bg-blue-700 transition-all"
                    >
                        {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />} Lưu đề thi
                    </button>
                </form>
            </Modal>

            {/* Modal Giao Đề cho Lớp Học */}
            <Modal isOpen={showAssignModal} onClose={handleCloseAssign} title={`Giao đề thi thử: ${testToAssign?.title}`}>
                <div className="space-y-6">
                    {!selectedClassForAssign ? (
                        <div className="space-y-3">
                            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Bước 1: Chọn lớp muốn giao</p>
                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                                {myClasses.map(cls => (
                                    <button 
                                        key={cls.id} 
                                        onClick={() => { setSelectedClassForAssign(cls); fetchClassProfiles(cls.students); }} 
                                        className="w-full p-4 bg-white border-2 border-slate-100 rounded-2xl flex justify-between items-center hover:border-indigo-500 hover:bg-slate-50 transition-all group"
                                    >
                                        <div className="text-left">
                                            <p className="font-bold text-slate-800 text-sm">{cls.name}</p>
                                            <p className="text-[10px] text-slate-400">{cls.students.length} Học sinh</p>
                                        </div>
                                        <ChevronRight size={18} className="text-slate-300 group-hover:text-indigo-500" />
                                    </button>
                                ))}
                                {myClasses.length === 0 && <p className="text-center py-10 text-slate-400 font-bold italic">Bạn chưa tạo lớp học nào.</p>}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <button onClick={() => setSelectedClassForAssign(null)} className="text-[11px] font-bold text-slate-400 flex items-center gap-1 hover:text-indigo-600">
                                    <ArrowLeft size={14} /> Đổi lớp
                                </button>
                                <p className="text-sm font-black text-slate-800 font-bold">Lớp {selectedClassForAssign.name}</p>
                            </div>
                            
                            <div className="bg-indigo-50 p-4 rounded-2xl flex items-center justify-between mb-2">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                                        <Users size={20} />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-black text-indigo-800 uppercase leading-none mb-1">Cả lớp</p>
                                        <p className="text-[10px] text-indigo-400 font-bold">Giao cho tất cả {selectedClassForAssign.students.length} học sinh</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => { setSelectedStudents([]); handleAssignToTarget(); }} 
                                    className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-[11px] font-bold shadow-md hover:bg-indigo-700"
                                >
                                    Giao cả lớp
                                </button>
                            </div>

                            <div className="space-y-2">
                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Hoặc chọn học sinh cụ thể:</p>
                                <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-1">
                                    {isLoadingProfiles ? (
                                        <div className="py-10 text-center"><Loader2 className="animate-spin mx-auto text-slate-300" /></div>
                                    ) : (
                                        classStudentProfiles.map(s => (
                                            <div 
                                                key={s.uid} 
                                                onClick={() => toggleStudentSelection(s.uid)} 
                                                className={`p-3 border-2 rounded-2xl flex justify-between items-center cursor-pointer transition-all ${selectedStudents.includes(s.uid) ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-50'}`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-[10px] font-black">
                                                        {s.name?.charAt(0)}
                                                    </div>
                                                    <span className="text-[12px] font-bold text-slate-700">{s.name}</span>
                                                </div>
                                                {selectedStudents.includes(s.uid) ? <CheckCircle2 size={18} className="text-indigo-600" /> : <div className="w-5 h-5 border-2 border-slate-100 rounded-full" />}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                            
                            {selectedStudents.length > 0 && (
                                <button 
                                    onClick={handleAssignToTarget} 
                                    className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black shadow-xl hover:bg-indigo-700 flex items-center justify-center gap-2 animate-fade-in"
                                >
                                    <UserCheck size={20} /> Giao cho {selectedStudents.length} học sinh đã chọn
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
};
