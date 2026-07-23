
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS, ACCOUNT_COLLECTIONS } from '../constants';
import { ClassData, UserProfile, StudentHomeroomInfo, Resource, ResourceAttempt } from '../types';
import { Modal } from '../components/Modal';
import { 
    Users, Plus, Trash2, Edit2, ChevronRight, Send, 
    ClipboardList, Home, BookOpen, Search, Save, X,
    User, MapPin, CreditCard, Info, Crown, Key, ShieldCheck, BarChart3, Clock, CheckCircle2, Copy, Link, FileSpreadsheet, Phone, LogIn, KeyRound, MapPinned, HeartOff, Loader2, MousePointerClick, Clock3, TrendingUp
} from 'lucide-react';

const profileCache = new Map<string, UserProfile>();

interface Props {
    user: UserProfile;
}

export const ClassesPage: React.FC<Props> = ({ user }) => {
    const [classes, setClasses] = useState<ClassData[]>([]);
    const [showModal, setShowModal] = useState<'subject' | 'homeroom' | 'join' | null>(null);
    const [newClassName, setNewClassName] = useState('');
    const [joinClassId, setJoinClassId] = useState('');
    const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
    const [classStudents, setClassStudents] = useState<UserProfile[]>([]);
    const [editingStudentInfo, setEditingStudentInfo] = useState<{uid: string, info: StudentHomeroomInfo} | null>(null);
    const [attempts, setAttempts] = useState<ResourceAttempt[]>([]);
    const [editingName, setEditingName] = useState<{uid: string, name: string} | null>(null);
    const [isLoadingStudents, setIsLoadingStudents] = useState(false);

    const isAdmin = user.role === 'admin';
    const isTeacher = user.role === 'teacher';
    const currentClass = classes.find(c => c.id === selectedClassId);

    const defaultHomeroomInfo: StudentHomeroomInfo = {
        fullName: '', dob: '', gender: 'Nam', ethnicity: 'Kinh', homeTown: '',
        idNumber: '', idDate: '', phone: '',
        isPoor: false, isNearPoor: false, isSpecialVillage: false,
        distance: '', lodgingStatus: 'Đi về',
        fatherName: '', fatherPhone: '', motherName: '', motherPhone: '',
        fatherDeceased: false, motherDeceased: false
    };

    const [tempInfo, setTempInfo] = useState<StudentHomeroomInfo>(defaultHomeroomInfo);

    useEffect(() => {
        let query;
        if (isAdmin) {
            query = db.collection(`artifacts/${APP_ID}/public/data/classes`);
        } else if (isTeacher) {
            query = db.collection(`artifacts/${APP_ID}/public/data/classes`).where('teacherId', '==', user.uid);
        } else {
            query = db.collection(`artifacts/${APP_ID}/public/data/classes`).where('students', 'array-contains', user.uid);
        }
        
        const unsub = query.onSnapshot((snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassData));
            setClasses(list);
            
            if (isTeacher && list.length !== user.classesUsed) {
                db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`).update({
                    classesUsed: list.length
                });
            }
        });
        return () => unsub();
    }, [user.uid, user.classesUsed, isAdmin, isTeacher]);

    useEffect(() => {
        if (currentClass) {
            const loadStudents = async () => {
                setIsLoadingStudents(true);
                const aids = Array.from(new Set([APP_ID, ...LEGACY_APP_IDS]));

                const studentPromises = currentClass.students.map(async (sid) => {
                    let studentProfile: any = null;
                    let studentAccount: any = null;

                    const profileResults = await Promise.all(aids.map(aid => db.doc(`artifacts/${aid}/public/data/system_users/${sid}`).get()));
                    const foundSnap = profileResults.find(snap => snap.exists);
                    if (foundSnap) studentProfile = foundSnap.data();

                    if (isAdmin || isTeacher || sid === user.uid) {
                        for (const aid of aids) {
                            for (const col of ACCOUNT_COLLECTIONS) {
                                try {
                                    const accSnap = await db.doc(`artifacts/${aid}/public/data/${col}/${sid}`).get();
                                    if (accSnap.exists) {
                                        studentAccount = accSnap.data();
                                        break;
                                    }
                                } catch (e) {}
                            }
                            if (studentAccount) break;
                        }
                    }

                    const result = {
                        uid: sid,
                        name: studentProfile?.name || studentAccount?.name || 'Thành viên mới',
                        role: 'student',
                        school: studentProfile?.school || studentAccount?.school || 'N/A',
                        password: studentAccount?.password || '******',
                        onlineTimeMonth: studentProfile?.onlineTimeMonth || 0,
                        ...studentProfile
                    } as UserProfile;

                    return result;
                });

                const results = await Promise.all(studentPromises);
                setClassStudents(results);
                setIsLoadingStudents(false);
            };
            loadStudents();

            if (!currentClass.isHomeroom) {
                // Thống kê theo tháng (từ mùng 1)
                const startOfMonth = new Date();
                startOfMonth.setDate(1);
                startOfMonth.setHours(0, 0, 0, 0);

                db.collection(`artifacts/${APP_ID}/public/data/resource_attempts`)
                  .where('createdAt', '>=', startOfMonth)
                  .onSnapshot(snap => {
                      const allAttempts = snap.docs.map(d => ({id: d.id, ...d.data()} as ResourceAttempt));
                      setAttempts(allAttempts.filter(a => currentClass.students.includes(a.userId)));
                  });
            }
        }
    }, [currentClass?.id, currentClass?.students, isAdmin, isTeacher, user.uid]);

    const handleCreateClass = async (type: 'subject' | 'homeroom') => {
        if(!newClassName.trim()) return;
        if (!isAdmin && user.classesUsed >= (user.classQuota || 2)) {
            alert(`Bạn đã đạt giới hạn tối đa ${(user.classQuota || 2)} lớp học. Vui lòng nâng cấp VIP để tạo thêm!`);
            return;
        }
        try {
            await db.collection(`artifacts/${APP_ID}/public/data/classes`).add({
                name: newClassName, teacherId: user.uid, teacherName: user.name, students: [],
                isHomeroom: type === 'homeroom', homeroomInfo: {}, createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            setShowModal(null); setNewClassName('');
        } catch (e) { alert("Lỗi tạo lớp: " + e); }
    };
    
    const handleJoinClass = async () => {
        if (!joinClassId.trim()) return;
        try {
            const classRef = db.doc(`artifacts/${APP_ID}/public/data/classes/${joinClassId.trim()}`);
            const doc = await classRef.get();
            if (!doc.exists) { alert("Mã lớp không tồn tại!"); return; }
            const classData = doc.data() as ClassData;
            if (classData.students && classData.students.includes(user.uid)) { alert("Bạn đã tham gia lớp này rồi!"); return; }
            await classRef.update({ students: firebase.firestore.FieldValue.arrayUnion(user.uid) });
            alert(`Đã tham gia lớp "${classData.name}" thành công!`);
            setShowModal(null); setJoinClassId('');
        } catch (e) { alert("Lỗi khi tham gia lớp: " + e); }
    };

    const handleDeleteClass = async (classId: string, event: React.MouseEvent) => {
        event.stopPropagation();
        if (!confirm("Bạn có chắc chắn muốn xóa lớp học này vĩnh viễn?")) return;
        try { await db.doc(`artifacts/${APP_ID}/public/data/classes/${classId}`).delete(); } catch (e) { alert("Lỗi xóa lớp: " + e); }
    };

    const handleUpdateLink = async (field: 'gradebookUrl' | 'classFundUrl', url: string) => {
        if (!currentClass) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/classes/${currentClass.id}`).update({ [field]: url });
            alert("Đã cập nhật liên kết thành công!");
        } catch (e) { alert("Lỗi cập nhật: " + e); }
    };

    const handleUpdateStudentName = async () => {
        if (!editingName) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/system_users/${editingName.uid}`).update({ name: editingName.name });
            const accRef = db.doc(`artifacts/${APP_ID}/public/data/system_accounts/${editingName.uid}`);
            const accSnap = await accRef.get();
            if (accSnap.exists) await accRef.update({ name: editingName.name });
            
            setClassStudents(prev => prev.map(s => s.uid === editingName.uid ? { ...s, name: editingName.name } : s));
            setEditingName(null);
            alert("Đã cập nhật tên học sinh!");
        } catch (e) { alert("Lỗi cập nhật tên: " + e); }
    };

    const handleSaveHomeroomInfo = async () => {
        if (!currentClass || !editingStudentInfo) return;
        try {
            const updatedInfo = { ...currentClass.homeroomInfo, [editingStudentInfo.uid]: tempInfo };
            await db.doc(`artifacts/${APP_ID}/public/data/classes/${currentClass.id}`).update({ homeroomInfo: updatedInfo });
            setEditingStudentInfo(null);
            alert("Đã lưu thông tin chủ nhiệm!");
        } catch (e) { alert("Lỗi lưu thông tin: " + e); }
    };

    const openHomeroomModal = (uid: string) => {
        const info = currentClass?.homeroomInfo?.[uid] || { ...defaultHomeroomInfo, fullName: classStudents.find(s=>s.uid === uid)?.name || '' };
        setTempInfo(info);
        setEditingStudentInfo({ uid, info });
    };

    const handleCopyText = (text: string) => {
        navigator.clipboard.writeText(text);
        alert(`Đã sao chép: ${text}`);
    };

    const handleCopyClassId = (id: string, event: React.MouseEvent) => {
        event.stopPropagation();
        navigator.clipboard.writeText(id);
        alert(`Đã sao chép mã lớp: ${id}`);
    };

    const getStudentStats = (student: UserProfile) => {
        const studentAttempts = attempts.filter(a => a.userId === student.uid);
        const onlineSeconds = (student as any).onlineTimeMonth || 0;
        const onlineHours = Math.floor(onlineSeconds / 3600);
        const onlineMinutes = Math.floor((onlineSeconds % 3600) / 60);

        return { 
            attemptCount: studentAttempts.length, 
            onlineTimeStr: `${onlineHours}h ${onlineMinutes}p`,
            onlineSeconds
        };
    };

    const classSummary = useMemo(() => {
        if (!currentClass || currentClass.isHomeroom) return null;
        let totalAttempts = attempts.length;
        let totalTimeSeconds = classStudents.reduce((acc, s) => acc + ((s as any).onlineTimeMonth || 0), 0);
        
        const hours = Math.floor(totalTimeSeconds / 3600);
        const mins = Math.floor((totalTimeSeconds % 3600) / 60);

        return {
            totalAttempts,
            totalTimeStr: `${hours} giờ ${mins} phút`
        };
    }, [attempts, classStudents, currentClass]);

    if (currentClass) {
        return (
            <div className="flex flex-col h-full animate-fade-in bg-slate-50 relative overflow-hidden font-sans">
                <div className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm flex flex-col">
                    <div className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <button onClick={() => {setSelectedClassId(null);}} className="text-slate-600 hover:text-black flex items-center gap-1 text-[11px] font-bold bg-slate-100 px-4 py-2.5 rounded-xl transition">
                                <ChevronRight className="rotate-180" size={14}/> Quay lại
                            </button>
                            <div>
                                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                                    {currentClass.name}
                                    {currentClass.isHomeroom ? <Home size={18} className="text-orange-500"/> : <BarChart3 size={18} className="text-blue-500"/>}
                                </h2>
                                <p className="text-[10px] font-bold text-slate-400">{currentClass.students.length} Học sinh • {currentClass.isHomeroom ? 'Lớp Chủ Nhiệm' : 'Lớp Bộ Môn'}</p>
                            </div>
                        </div>
                        <div className="flex-1 w-full md:w-auto flex justify-end">
                            <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200 w-full md:max-w-md">
                                <div className="p-2 bg-white rounded-xl shadow-sm text-green-600">
                                    <FileSpreadsheet size={18} />
                                </div>
                                <input 
                                    type="text" 
                                    placeholder={currentClass.isHomeroom ? "Dán link Google Sheet Quỹ lớp..." : "Dán link Google Sheet Sổ điểm..."}
                                    className="flex-1 bg-transparent text-[12px] font-medium outline-none text-slate-700 min-w-0"
                                    defaultValue={currentClass.isHomeroom ? currentClass.classFundUrl : currentClass.gradebookUrl}
                                    onBlur={(e) => handleUpdateLink(currentClass.isHomeroom ? 'classFundUrl' : 'gradebookUrl', e.target.value)}
                                    disabled={!isTeacher && !isAdmin} 
                                />
                                {((currentClass.isHomeroom && currentClass.classFundUrl) || (!currentClass.isHomeroom && currentClass.gradebookUrl)) && (
                                    <a href={currentClass.isHomeroom ? currentClass.classFundUrl : currentClass.gradebookUrl} target="_blank" rel="noreferrer" className="p-2 bg-blue-100 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all"><Link size={14} /></a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 pb-32 no-scrollbar">
                    {isLoadingStudents ? (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
                            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                            <p className="text-[11px] font-bold uppercase tracking-widest">Đang tải danh sách thành viên...</p>
                        </div>
                    ) : (
                        <>
                        {!currentClass.isHomeroom && (
                            <div className="space-y-6">
                                {/* Dashboard tóm tắt lớp */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-5 group hover:shadow-lg transition-all">
                                        <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                                            <MousePointerClick size={28} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tổng lượt làm bài tháng này</p>
                                            <h3 className="text-2xl font-black text-slate-900 leading-none mt-1">{classSummary?.totalAttempts} lượt</h3>
                                        </div>
                                    </div>
                                    <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-5 group hover:shadow-lg transition-all">
                                        <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                                            <Clock3 size={28} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tổng thời gian học tập tháng này</p>
                                            <h3 className="text-2xl font-black text-slate-900 leading-none mt-1">{classSummary?.totalTimeStr}</h3>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
                                    <div className="p-5 bg-blue-50/50 border-b border-blue-100 flex justify-between items-center">
                                        <h3 className="text-[13px] font-black text-blue-800 flex items-center gap-2"><TrendingUp size={16}/> Thống kê chi tiết chuyên cần (Tháng này)</h3>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold text-slate-400 bg-white px-3 py-1 rounded-full border border-slate-100 italic">Dữ liệu từ mùng 1 đến nay</span>
                                            <span className="text-[10px] font-bold text-blue-500 bg-white px-3 py-1 rounded-full shadow-sm">Mã: {currentClass.id}</span>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse min-w-[900px]">
                                            <thead className="bg-slate-50 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                                <tr>
                                                    <th className="p-4 w-12 text-center">#</th>
                                                    <th className="p-4">Học sinh</th>
                                                    <th className="p-4">Tài khoản (UID/Pass)</th>
                                                    <th className="p-4 text-center">Số lượt làm bài</th>
                                                    <th className="p-4 text-center">Thời gian học tập</th>
                                                    <th className="p-4 text-right">Thao tác</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {classStudents.map((s, idx) => {
                                                    const stats = getStudentStats(s);
                                                    const canSeePass = isTeacher || isAdmin || s.uid === user.uid;
                                                    return (
                                                        <tr key={s.uid} className="hover:bg-slate-50 transition-colors group">
                                                            <td className="p-4 text-center font-bold text-slate-300">{idx + 1}</td>
                                                            <td className="p-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-black text-sm">{s.name.charAt(0)}</div>
                                                                    <div>
                                                                        <div className="flex items-center gap-2">
                                                                            <p className="font-bold text-slate-800 text-[13px]">{s.name}</p>
                                                                            {canSeePass && (
                                                                                <button onClick={() => setEditingName({uid: s.uid, name: s.name})} className="text-blue-400 hover:text-blue-600 p-1 bg-blue-50 rounded-md transition-all"><Edit2 size={12}/></button>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-[10px] text-slate-400 font-bold">UID: {s.uid}</p>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="p-4">
                                                                {canSeePass ? (
                                                                    <div className="flex flex-col gap-1.5">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-[9px] font-black text-slate-300 uppercase">UID:</span>
                                                                            <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer group/uid" onClick={() => handleCopyText(s.uid)}>
                                                                                <code className="text-[11px] font-black text-slate-700">{s.uid}</code>
                                                                                <Copy size={11} className="text-slate-400" />
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-[9px] font-black text-slate-300 uppercase">Pass:</span>
                                                                            <div className="flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-lg border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer group/pass" onClick={() => handleCopyText(s.password || '')}>
                                                                                <code className="text-[11px] font-black text-emerald-700">{s.password}</code>
                                                                                <Copy size={11} className="text-emerald-400" />
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-[11px] text-slate-300 italic flex items-center gap-1"><ShieldCheck size={14}/> Bảo mật</span>
                                                                )}
                                                            </td>
                                                            <td className="p-4 text-center">
                                                                <div className="inline-flex flex-col items-center">
                                                                    <span className="font-black text-blue-600 text-base">{stats.attemptCount}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-4 text-center">
                                                                <div className="inline-flex flex-col items-center">
                                                                    <span className="font-black text-emerald-600 text-base">{stats.onlineTimeStr}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-4 text-right">
                                                                {(isTeacher || isAdmin) && (
                                                                    <button onClick={() => {if(confirm("Xóa học sinh này khỏi lớp?")) { const newStudents = currentClass.students.filter(id => id !== s.uid); db.doc(`artifacts/${APP_ID}/public/data/classes/${currentClass.id}`).update({students: newStudents}); }}} className="p-2.5 text-slate-400 hover:text-red-500 bg-white border border-slate-100 rounded-xl hover:shadow-md transition-all">
                                                                        <Trash2 size={18}/>
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {currentClass.isHomeroom && (
                            <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
                                <div className="p-5 bg-orange-50/50 border-b border-orange-100 flex justify-between items-center">
                                    <h3 className="text-[13px] font-black text-orange-800 flex items-center gap-2"><ClipboardList size={16}/> Danh sách & Tài khoản lớp chủ nhiệm</h3>
                                    <span className="text-[10px] font-bold text-orange-400 bg-white px-3 py-1 rounded-full shadow-sm">Mã lớp: {currentClass.id}</span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse min-w-[1200px]">
                                        <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                            <tr>
                                                <th className="p-4 w-12 text-center sticky left-0 bg-slate-50 z-10 border-r border-slate-100">#</th>
                                                <th className="p-4 sticky left-12 bg-slate-50 z-10 border-r border-slate-100 min-w-[200px]">Học sinh</th>
                                                <th className="p-4 min-w-[180px]">Tài khoản (UID/Pass)</th>
                                                <th className="p-4 min-w-[150px]">Thông tin cá nhân</th>
                                                <th className="p-4 min-w-[150px]">CCCD/Định danh</th>
                                                <th className="p-4 min-w-[150px]">Diện chính sách</th>
                                                <th className="p-4 min-w-[180px]">Liên hệ</th>
                                                <th className="p-4 text-center sticky right-0 bg-slate-50 z-10 border-l border-slate-100">Thao tác</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {classStudents.map((s, idx) => {
                                                const info = currentClass.homeroomInfo?.[s.uid] || {};
                                                const canSeePass = isTeacher || isAdmin || s.uid === user.uid;
                                                return (
                                                    <tr key={s.uid} className="hover:bg-slate-50 transition-colors group">
                                                        <td className="p-4 text-center font-bold text-slate-300 sticky left-0 bg-white group-hover:bg-slate-50 border-r border-slate-100">{idx + 1}</td>
                                                        <td className="p-4 sticky left-12 bg-white group-hover:bg-slate-50 border-r border-slate-100">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-black text-sm">{s.name.charAt(0)}</div>
                                                                <div>
                                                                    <div className="flex items-center gap-2">
                                                                        <p className="font-bold text-slate-800 text-[13px] truncate max-w-[120px]">{s.name}</p>
                                                                        {canSeePass && (
                                                                            <button onClick={() => setEditingName({uid: s.uid, name: s.name})} className="text-orange-400 hover:text-orange-600 p-1 bg-orange-50 rounded-md transition-all"><Edit2 size={12}/></button>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-[10px] text-slate-400 font-bold">UID: {s.uid}</p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="p-4">
                                                            {canSeePass ? (
                                                                <div className="flex flex-col gap-1.5">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[9px] font-black text-slate-300 uppercase">UID:</span>
                                                                        <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer group/uid" onClick={() => handleCopyText(s.uid)}>
                                                                            <code className="text-[11px] font-bold text-slate-600">{s.uid}</code>
                                                                            <Copy size={11} className="text-slate-400" />
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[9px] font-black text-slate-300 uppercase">Pass:</span>
                                                                        <div className="flex items-center gap-1.5 bg-orange-50 px-2 py-0.5 rounded border border-orange-100 hover:bg-orange-100 transition-colors cursor-pointer group/pass" onClick={() => handleCopyText(s.password || '')}>
                                                                            <code className="text-[11px] font-bold text-orange-600">{s.password}</code>
                                                                            <Copy size={11} className="text-orange-400" />
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ) : <span className="text-[10px] text-slate-300 italic">Bảo mật</span>}
                                                        </td>
                                                        <td className="p-4 align-top">
                                                            <div className="space-y-1 text-[11px]">
                                                                <p><span className="text-slate-400 font-bold">NS:</span> {info.dob || '--/--/----'}</p>
                                                                <p><span className="text-slate-400 font-bold">DT:</span> {info.ethnicity || 'Kinh'}</p>
                                                                <p><span className="text-slate-400 font-bold">GT:</span> {info.gender || '---'}</p>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 align-top">
                                                            <div className="space-y-1 text-[11px]">
                                                                <p className="truncate max-w-[140px]"><span className="text-slate-400 font-bold">Số:</span> {info.idNumber || '---'}</p>
                                                                <p><span className="text-slate-400 font-bold">Ngày:</span> {info.idDate || '--/--/----'}</p>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 align-top">
                                                            <div className="flex flex-wrap gap-1">
                                                                {info.isPoor && <span className="px-2 py-0.5 bg-red-50 text-red-600 border border-red-100 rounded text-[9px] font-bold">Nghèo</span>}
                                                                {info.isNearPoor && <span className="px-2 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 rounded text-[9px] font-bold">Cận nghèo</span>}
                                                                {info.isSpecialVillage && <span className="px-2 py-0.5 bg-blue-50 text-blue-600 border border-blue-100 rounded text-[9px] font-bold">Thôn ĐBKK</span>}
                                                            </div>
                                                        </td>
                                                        <td className="p-4 align-top">
                                                            <div className="space-y-1 text-[11px]">
                                                                {info.phone && <p className="flex items-center gap-1"><Phone size={10} className="text-blue-500"/> {info.phone}</p>}
                                                                {(info.fatherPhone || info.motherPhone) && (
                                                                    <p className="flex items-center gap-1 font-bold text-slate-700"><Users size={10} className="text-orange-500"/> {info.fatherPhone || info.motherPhone}</p>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="p-4 text-center sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100">
                                                            <div className="flex gap-1.5 justify-center">
                                                                {(isTeacher || isAdmin || s.uid === user.uid) && (
                                                                    <button onClick={() => openHomeroomModal(s.uid)} className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm border border-blue-100" title="Sửa thông tin cá nhân"><ClipboardList size={16}/></button>
                                                                )}
                                                                {(isTeacher || isAdmin) && (
                                                                    <button onClick={() => {if(confirm("Xóa học sinh này khỏi lớp?")) { const newStudents = currentClass.students.filter(id => id !== s.uid); db.doc(`artifacts/${APP_ID}/public/data/classes/${currentClass.id}`).update({students: newStudents}); }}} className="p-2.5 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm border border-red-100" title="Xóa khỏi lớp"><Trash2 size={16}/></button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                        </>
                    )}
                </div>

                <Modal isOpen={!!editingName} onClose={() => setEditingName(null)} title="Thay đổi họ tên học sinh">
                    {editingName && (
                        <div className="space-y-6">
                            <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex items-center gap-4">
                                <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center font-black text-blue-600 shadow-sm">{editingName.name.charAt(0)}</div>
                                <div><p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Đang chỉnh sửa</p><p className="text-sm font-bold text-slate-700">{editingName.uid}</p></div>
                            </div>
                            <input type="text" className="w-full border-2 border-slate-100 p-4 rounded-2xl font-black text-slate-800 outline-none focus:border-blue-400 bg-slate-50" value={editingName.name} onChange={e => setEditingName({...editingName, name: e.target.value})} autoFocus />
                            <div className="flex gap-3">
                                <button onClick={() => setEditingName(null)} className="flex-1 py-4 rounded-2xl font-bold text-slate-400 hover:bg-slate-100 transition-all">Hủy bỏ</button>
                                <button onClick={handleUpdateStudentName} className="flex-[2] bg-blue-600 text-white py-4 rounded-2xl font-black shadow-lg hover:bg-blue-700 transition-all flex items-center justify-center gap-2"><Save size={18}/> Lưu thay đổi</button>
                            </div>
                        </div>
                    )}
                </Modal>

                <Modal isOpen={!!editingStudentInfo} onClose={() => setEditingStudentInfo(null)} title="Hồ sơ chi tiết học sinh">
                    <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 no-scrollbar">
                        <div className="bg-slate-50 p-5 rounded-[24px] space-y-4 border border-slate-200">
                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-2 flex items-center gap-2"><User size={14}/> Thông tin nhân thân</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Ngày sinh</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" placeholder="dd/mm/yyyy" value={tempInfo.dob} onChange={e => setTempInfo({...tempInfo, dob: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Giới tính</label>
                                    <select className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.gender} onChange={e => setTempInfo({...tempInfo, gender: e.target.value as any})}><option value="Nam">Nam</option><option value="Nữ">Nữ</option></select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Dân tộc</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.ethnicity} onChange={e => setTempInfo({...tempInfo, ethnicity: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">SĐT</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.phone} onChange={e => setTempInfo({...tempInfo, phone: e.target.value})} />
                                </div>
                                <div className="col-span-2 space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Quê quán</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" placeholder="Xã, Huyện, Tỉnh..." value={tempInfo.homeTown} onChange={e => setTempInfo({...tempInfo, homeTown: e.target.value})} />
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-50 p-5 rounded-[24px] space-y-4 border border-slate-200">
                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-2 flex items-center gap-2"><CreditCard size={14}/> Định danh & Chỗ ở</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Số CCCD/Định danh</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.idNumber} onChange={e => setTempInfo({...tempInfo, idNumber: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Ngày cấp</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" placeholder="dd/mm/yyyy" value={tempInfo.idDate} onChange={e => setTempInfo({...tempInfo, idDate: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Hình thức ở</label>
                                    <select className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.lodgingStatus} onChange={e => setTempInfo({...tempInfo, lodgingStatus: e.target.value as any})}><option value="Đi về">Đi về</option><option value="Ở trọ">Ở trọ</option><option value="Bán trú">Bán trú</option></select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Khoảng cách (km)</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" placeholder="Số km từ nhà tới trường..." value={tempInfo.distance} onChange={e => setTempInfo({...tempInfo, distance: e.target.value})} />
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-50 p-5 rounded-[24px] space-y-4 border border-slate-200">
                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-2 flex items-center gap-2"><ShieldCheck size={14}/> Diện chính sách</h4>
                            <div className="grid grid-cols-1 gap-2">
                                <label className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 cursor-pointer">
                                    <input type="checkbox" className="w-5 h-5 accent-orange-500" checked={tempInfo.isPoor} onChange={e => setTempInfo({...tempInfo, isPoor: e.target.checked})} />
                                    <span className="text-sm font-bold text-slate-700">Hộ nghèo</span>
                                </label>
                                <label className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 cursor-pointer">
                                    <input type="checkbox" className="w-5 h-5 accent-orange-500" checked={tempInfo.isNearPoor} onChange={e => setTempInfo({...tempInfo, isNearPoor: e.target.checked})} />
                                    <span className="text-sm font-bold text-slate-700">Hộ cận nghèo</span>
                                </label>
                                <label className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 cursor-pointer">
                                    <input type="checkbox" className="w-5 h-5 accent-orange-500" checked={tempInfo.isSpecialVillage} onChange={e => setTempInfo({...tempInfo, isSpecialVillage: e.target.checked})} />
                                    <span className="text-sm font-bold text-slate-700">Thôn đặc biệt khó khăn</span>
                                </label>
                            </div>
                        </div>

                        <div className="bg-slate-50 p-5 rounded-[24px] space-y-4 border border-slate-200">
                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-2 flex items-center gap-2"><Users size={14}/> Thông tin gia đình</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">Họ tên Bố</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.fatherName} onChange={e => setTempInfo({...tempInfo, fatherName: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500">SĐT Bố</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.fatherPhone} onChange={e => setTempInfo({...tempInfo, fatherPhone: e.target.value})} />
                                </div>
                                <div className="col-span-2">
                                    <label className="flex items-center gap-2 p-2 bg-red-50 text-red-600 rounded-lg cursor-pointer">
                                        <input type="checkbox" checked={tempInfo.fatherDeceased} onChange={e => setTempInfo({...tempInfo, fatherDeceased: e.target.checked})} />
                                        <span className="text-[11px] font-bold flex items-center gap-1"><HeartOff size={12}/> Bố đã mất</span>
                                    </label>
                                </div>
                                <div className="space-y-1 mt-2">
                                    <label className="text-[10px] font-bold text-slate-500">Họ tên Mẹ</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.motherName} onChange={e => setTempInfo({...tempInfo, motherName: e.target.value})} />
                                </div>
                                <div className="space-y-1 mt-2">
                                    <label className="text-[10px] font-bold text-slate-500">SĐT Mẹ</label>
                                    <input type="text" className="w-full border p-3 rounded-xl text-sm font-bold bg-white" value={tempInfo.motherPhone} onChange={e => setTempInfo({...tempInfo, motherPhone: e.target.value})} />
                                </div>
                                <div className="col-span-2">
                                    <label className="flex items-center gap-2 p-2 bg-red-50 text-red-600 rounded-lg cursor-pointer">
                                        <input type="checkbox" checked={tempInfo.motherDeceased} onChange={e => setTempInfo({...tempInfo, motherDeceased: e.target.checked})} />
                                        <span className="text-[11px] font-bold flex items-center gap-1"><HeartOff size={12}/> Mẹ đã mất</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <button onClick={handleSaveHomeroomInfo} className="w-full bg-orange-600 text-white py-5 rounded-[24px] font-black shadow-xl hover:bg-orange-700 transition-all flex items-center justify-center gap-2"><Save size={20}/> Lưu hồ sơ học sinh</button>
                    </div>
                </Modal>
            </div>
        );
    }

    return (
        <div className="animate-fade-in pb-24 p-4 space-y-6 h-full overflow-y-auto no-scrollbar font-sans">
            <div className="flex justify-between items-center mb-2">
                 <h2 className="text-2xl font-black text-slate-900 tracking-tight">Quản lý lớp học</h2>
                 <div className="flex gap-2">
                    {(isTeacher || isAdmin) && (
                        <><button onClick={() => setShowModal('subject')} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl text-[11px] font-bold shadow-lg hover:bg-blue-700 transition flex items-center gap-2"><Plus size={16}/> Lớp bộ môn</button>
                        <button onClick={() => setShowModal('homeroom')} className="bg-orange-500 text-white px-5 py-2.5 rounded-xl text-[11px] font-bold shadow-lg hover:bg-orange-600 transition flex items-center gap-2"><Home size={16}/> Lớp chủ nhiệm</button></>
                    )}
                    {!isTeacher && !isAdmin && (
                        <button onClick={() => setShowModal('join')} className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-[11px] font-bold shadow-lg hover:bg-indigo-700 transition flex items-center gap-2"><LogIn size={16}/> Tham gia lớp</button>
                    )}
                 </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {classes.map(c => (
                    <div key={c.id} onClick={() => setSelectedClassId(c.id)} className={`p-6 rounded-[32px] shadow-sm border hover:shadow-2xl transition-all cursor-pointer flex flex-col h-full group relative overflow-hidden ${c.isHomeroom ? 'bg-orange-50 border-orange-100 hover:border-orange-400' : 'bg-white border-slate-200 hover:border-blue-400'}`}>
                        {(isTeacher || isAdmin) && (
                            <button onClick={(e) => handleDeleteClass(c.id, e)} className="absolute top-4 right-4 p-2 bg-white/50 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-full transition-all z-10"><Trash2 size={18} /></button>
                        )}
                        <div className="mb-4 pr-8">
                            {c.isHomeroom ? <Home className="text-orange-500 mb-2" size={28}/> : <BarChart3 className="text-blue-500 mb-2" size={28}/>}
                            <h3 className={`text-xl font-black mb-1 line-clamp-2 ${c.isHomeroom ? 'text-orange-900' : 'text-slate-900'}`}>{c.name}</h3>
                            <p className={`text-[10px] font-bold ${c.isHomeroom ? 'text-orange-400' : 'text-slate-400'}`}>{c.isHomeroom ? 'Lớp chủ nhiệm' : 'Lớp bộ môn'}</p>
                            <div className="mt-4 flex items-center gap-2">
                                <KeyRound size={12} className="text-slate-400" />
                                <div onClick={(e) => handleCopyClassId(c.id, e)} className="bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-[11px] font-mono font-black text-slate-700 flex items-center gap-2 hover:border-blue-400 transition-all shadow-sm">
                                    {c.id} <Copy size={12} />
                                </div>
                            </div>
                        </div>
                        <div className={`mt-auto pt-4 border-t flex justify-between items-center text-[11px] font-black ${c.isHomeroom ? 'border-orange-200 text-orange-600' : 'border-slate-50 text-blue-600'}`}>
                            <div className="flex items-center gap-2"><Users size={14}/><span>{c.students.length} Học sinh</span></div>
                            <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform"><ChevronRight size={18}/></div>
                        </div>
                    </div>
                ))}
            </div>
            <Modal isOpen={showModal !== null} onClose={() => setShowModal(null)} title={showModal === 'join' ? "Tham gia lớp" : "Tạo lớp"}>
                {showModal === 'join' ? (
                    <div className="space-y-6">
                        <input type="text" placeholder="Mã lớp..." className="w-full border-4 border-indigo-50 p-6 rounded-[32px] outline-none bg-slate-50 text-2xl font-black text-indigo-600 text-center uppercase" value={joinClassId} onChange={e=>setJoinClassId(e.target.value)} autoFocus />
                        <button onClick={handleJoinClass} className="w-full bg-indigo-600 text-white py-6 rounded-[32px] font-black tracking-widest shadow-xl hover:bg-indigo-700 flex items-center justify-center gap-3"><LogIn size={24}/> Vào lớp ngay</button>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <input type="text" placeholder="Tên lớp..." className="w-full border-4 border-slate-50 p-6 rounded-[32px] outline-none bg-slate-50 text-xl font-black text-slate-700 shadow-inner" value={newClassName} onChange={e=>setNewClassName(e.target.value)} autoFocus />
                        <button onClick={() => handleCreateClass(showModal === 'homeroom' ? 'homeroom' : 'subject')} className={`w-full text-white py-6 rounded-[32px] font-black tracking-widest shadow-xl flex items-center justify-center gap-3 ${showModal === 'homeroom' ? 'bg-orange-500 hover:bg-orange-600 shadow-orange-100' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-100'}`}><Plus size={24}/> Xác nhận tạo lớp</button>
                    </div>
                )}
            </Modal>
        </div>
    );
};
