
import React, { useState, useEffect, useMemo } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID } from '../constants';
import { UserProfile, Resource } from '../types';
import { ClipboardCheck, Clock, ExternalLink, BookOpen, Search, Loader2, Calendar, CheckCircle2, Folder, ArrowLeft, User } from 'lucide-react';

interface Assignment {
    id: string;
    resourceId: string;
    resourceTitle: string;
    className: string;
    teacherId: string;
    teacherName?: string;
    assignedAt: any;
    status: string;
}

interface Props {
    user: UserProfile;
}

export const AssignmentsPage: React.FC<Props> = ({ user }) => {
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [resources, setResources] = useState<Record<string, Resource>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);

    useEffect(() => {
        setIsLoading(true);
        const unsubAssignments = db.collection(`artifacts/${APP_ID}/public/data/assignments`)
            .where('studentId', '==', user.uid)
            .onSnapshot(async (snap) => {
                const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as Assignment))
                    .sort((a, b) => (b.assignedAt?.seconds || 0) - (a.assignedAt?.seconds || 0));
                setAssignments(list);

                const resIds: string[] = Array.from(new Set(list.map(a => a.resourceId)));
                const resData: Record<string, Resource> = {};
                
                await Promise.all(resIds.map(async (id) => {
                    const rSnap = await db.doc(`artifacts/${APP_ID}/public/data/math_resources_v2/${id}`).get();
                    if (rSnap.exists) {
                        resData[id] = { id, ...rSnap.data() } as Resource;
                    }
                }));
                setResources(resData);
                setIsLoading(false);
            });

        return () => unsubAssignments();
    }, [user.uid]);

    // Ghi nhận lượt làm bài khi bấm nút
    const handleTrackAttempt = async (res: Resource) => {
        if (user.role !== 'student') return;
        try {
            await db.collection(`artifacts/${APP_ID}/public/data/resource_attempts`).add({
                userId: user.uid,
                userName: user.name,
                resourceId: res.id,
                resourceTitle: res.title,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (e) { console.error("Error tracking attempt:", e); }
    };

    const formatDate = (timestamp: any) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    };

    const filtered = assignments.filter(a => 
        a.resourceTitle.toLowerCase().includes(searchTerm.toLowerCase()) || 
        a.className.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const assignmentsByTeacher = useMemo(() => {
        const groups: Record<string, { name: string, assignments: Assignment[], teacherId: string }> = {};
        filtered.forEach(a => {
            const id = a.teacherId || 'unknown';
            const name = a.teacherName || 'Giáo viên';
            if (!groups[id]) {
                groups[id] = { name, assignments: [], teacherId: id };
            }
            groups[id].assignments.push(a);
        });
        return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name));
    }, [filtered]);

    const displayAssignments = useMemo(() => {
        if (!selectedTeacherId) return [];
        return filtered.filter(a => a.teacherId === selectedTeacherId);
    }, [filtered, selectedTeacherId]);

    return (
        <div className="animate-fade-in space-y-6 pb-24">
            <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-4">
                    {selectedTeacherId && (
                        <button onClick={() => setSelectedTeacherId(null)} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 border border-slate-200">
                            <ArrowLeft size={18}/>
                        </button>
                    )}
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                            <ClipboardCheck className="text-blue-600" size={28} /> 
                            {selectedTeacherId 
                                ? `Bài tập từ: ${assignmentsByTeacher.find(t => t.teacherId === selectedTeacherId)?.name || 'Giáo viên'}`
                                : 'Nhiệm vụ học tập'
                            }
                        </h2>
                        <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest">Danh sách bài tập giáo viên đã giao cho bạn</p>
                    </div>
                </div>
                <div className="relative w-full md:w-72">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                    <input 
                        type="text" 
                        placeholder="Tìm bài tập..." 
                        className="w-full bg-slate-50 border border-slate-200 p-3 pl-12 rounded-2xl text-sm font-bold outline-none focus:border-blue-400 transition-all"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-300 gap-4">
                    <Loader2 size={40} className="animate-spin text-blue-500" />
                    <p className="text-[12px] font-black uppercase tracking-widest">Đang tải danh sách bài tập...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {!selectedTeacherId && !searchTerm ? (
                        assignmentsByTeacher.map(group => (
                            <button 
                                key={group.teacherId} 
                                onClick={() => setSelectedTeacherId(group.teacherId)}
                                className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-xl transition-all group flex flex-col items-center text-center border-b-4 border-b-transparent hover:border-b-blue-600"
                            >
                                <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-[28px] flex items-center justify-center mb-4 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-inner">
                                    <Folder size={40} />
                                </div>
                                <h3 className="text-[16px] font-black text-slate-800 mb-1">{group.name}</h3>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{group.assignments.length} bài tập</p>
                            </button>
                        ))
                    ) : (
                        (searchTerm ? filtered : displayAssignments).map(a => {
                            const res = resources[a.resourceId];
                            return (
                                <div key={a.id} className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-xl transition-all group flex flex-col border-b-4 border-b-transparent hover:border-b-blue-600">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center shadow-inner">
                                            <BookOpen size={24} />
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] font-black px-3 py-1 bg-green-50 text-green-600 rounded-full border border-green-100 flex items-center gap-1">
                                                <CheckCircle2 size={12} /> {a.className}
                                            </span>
                                            <p className="text-[10px] text-slate-400 font-bold mt-1 flex items-center justify-end gap-1">
                                                <Clock size={10} /> {formatDate(a.assignedAt)}
                                            </p>
                                        </div>
                                    </div>

                                    <h3 className="text-[15px] font-black text-slate-800 leading-tight mb-4 group-hover:text-blue-700 transition-colors line-clamp-2 min-h-[40px]">
                                        {a.resourceTitle}
                                    </h3>

                                    <div className="mt-auto space-y-3">
                                        <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                                            <div className="flex flex-col">
                                                <span className="text-[9px] font-black text-slate-300 uppercase">Trạng thái</span>
                                                <span className="text-[11px] font-bold text-slate-600">Đang hoạt động</span>
                                            </div>
                                            {res && (
                                                <a 
                                                    href={res.originalLink || res.embedUrl} 
                                                    target="_blank" 
                                                    rel="noreferrer"
                                                    onClick={() => handleTrackAttempt(res)}
                                                    className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-black text-[12px] shadow-lg shadow-blue-500/20 hover:bg-blue-700 hover:scale-105 transition-all flex items-center gap-2"
                                                >
                                                    Làm bài <ExternalLink size={14} />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};
