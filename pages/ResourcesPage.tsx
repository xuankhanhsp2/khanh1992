
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { db, firebase } from '../services/firebase';
import { APP_ID, SUBJECTS, SUBJECT_CHAPTERS, LEGACY_APP_IDS, POTENTIAL_COLLECTIONS, ACCOUNT_COLLECTIONS } from '../constants';
import { Resource, UserProfile, ClassData } from '../types';
import { FileText, Search, ArrowLeft, Plus, X, Calendar, Loader2, PlayCircle, Table, Coins, Save, Folder, FileSpreadsheet, Link, Edit3, Copy, Check, Users, Trash2, ExternalLink, Home, Globe, CheckCircle2, UserCheck, ChevronRight, ClipboardCopy, FileCheck, Eye, Upload, Download, ChevronDown, List, ArrowUp, ArrowDown } from 'lucide-react';
import { Modal } from '../components/Modal';

interface Props {
    user: UserProfile;
    systemYear: string;
}

const normalizeSubjectCode = (val: string): string => {
    if (!val) return 'Toan';
    const s = val.trim().toLowerCase();
    if (s.includes('địa') || s.includes('dia')) return 'Dia';
    if (s.includes('toán') || s.includes('toan')) return 'Toan';
    if (s.includes('vật') || s === 'lý' || s === 'ly' || s.startsWith('lý') || s.startsWith('ly') || s.includes('vật lý') || s.includes('vật lí')) return 'Ly';
    if (s.includes('hóa') || s.includes('hoa')) return 'Hoa';
    if (s.includes('sinh')) return 'Sinh';
    if (s.includes('sử') || s.includes('su') || s.includes('lịch')) return 'Su';
    if (s.includes('văn') || s.includes('van') || s.includes('ngữ')) return 'Van';
    if (s.includes('anh') || s.includes('english')) return 'Anh';
    if (s.includes('tin')) return 'Tin';
    return 'Khac';
};

const isSameSubjectCode = (sub1?: string, sub2?: string): boolean => {
    if (!sub1 || !sub2) return false;
    if (sub1 === sub2) return true;
    return normalizeSubjectCode(sub1) === normalizeSubjectCode(sub2);
};

export const ResourcesPage: React.FC<Props> = ({ user, systemYear }) => {
    const [level, setLevel] = useState<'tiu_hoc' | 'thcs' | 'thpt'>('thpt');
    const [subject, setSubject] = useState('Toan');
    const [grade, setGrade] = useState('12');
    const [series, setSeries] = useState('Ket Noi'); 
    const [activeTab, setActiveTab] = useState<'exam' | 'lesson_plan' | 'lesson'>('exam');
    const [resources, setResources] = useState<Resource[]>([]);
    const [resourceSearch, setResourceSearch] = useState('');
    const [viewScope, setViewScope] = useState<'my_school' | 'other_schools'>('my_school');
    const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [customChapters, setCustomChapters] = useState<any[]>([]);
    const [customSubChapters, setCustomSubChapters] = useState<any[]>([]);
    const [hiddenPresetChapters, setHiddenPresetChapters] = useState<any[]>([]);
    const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
    const [newSubChapter, setNewSubChapter] = useState('');
    const [isTopicListExpanded, setIsTopicListExpanded] = useState(false);

    const gradesForLevel = useMemo(() => {
        if (level === 'tiu_hoc') return ['1', '2', '3', '4', '5'];
        if (level === 'thcs') return ['6', '7', '8', '9'];
        return ['10', '11', '12'];
    }, [level]);

    useEffect(() => {
        if (!gradesForLevel.includes(grade)) {
            setGrade(gradesForLevel[0]);
            setSelectedChapter(null);
        }
    }, [level, gradesForLevel, grade]);

    useEffect(() => {
        return db.collection(`artifacts/${APP_ID}/public/data/custom_folders`).onSnapshot(snap => {
            setCustomChapters(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
    }, []);

    useEffect(() => {
        return db.collection(`artifacts/${APP_ID}/public/data/custom_sub_chapters`).onSnapshot(snap => {
            setCustomSubChapters(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
    }, []);

    useEffect(() => {
        return db.collection(`artifacts/${APP_ID}/public/data/hidden_preset_chapters`).onSnapshot(snap => {
            setHiddenPresetChapters(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
    }, []);

    useEffect(() => {
        setSelectedTopic(null);
    }, [selectedChapter, subject, grade, series]);

    const activeChapters = useMemo(() => {
        const chaptersFromConfig = SUBJECT_CHAPTERS[subject]?.[grade]?.[series] || [
            "Chương 1: Kiến thức cơ bản và ôn tập đầu năm",
            "Chương 2: Nội dung học tập trọng tâm Học kỳ 1",
            "Chương 3: Đề ôn tập giữa học kỳ 1",
            "Chương 4: Đề ôn tập học kỳ 1",
            "Chương 5: Nội dung học tập trọng tâm Học kỳ 2",
            "Chương 6: Đề ôn tập giữa học kỳ 2",
            "Chương 7: Đề ôn tập học kỳ 2",
            "Ôn tập và kiểm tra tổng hợp cuối năm"
        ];
        
        const hiddenSet = new Set(
            hiddenPresetChapters
                .filter(h => isSameSubjectCode(h.subject, subject) && h.grade === grade && h.series === series)
                .map(h => (h.chapterName || '').trim().toLowerCase())
        );

        const validPreset = chaptersFromConfig.filter(c => !hiddenSet.has(c.trim().toLowerCase()));

        const matchingCustoms = customChapters
            .filter(c => isSameSubjectCode(c.subject, subject) && c.grade === grade && c.series === series)
            .sort((a, b) => {
                const getTime = (item: any) => {
                    if (item.createdAt?.seconds) return item.createdAt.seconds * 1000 + (item.createdAt.nanoseconds || 0) / 1000000;
                    if (typeof item.createdAt === 'number') return item.createdAt;
                    if (item.createdAt instanceof Date) return item.createdAt.getTime();
                    return 0;
                };
                const timeA = getTime(a);
                const timeB = getTime(b);
                if (timeA !== timeB) return timeA - timeB;
                return (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' });
            })
            .map(c => c.name);

        const combined = [...validPreset, ...matchingCustoms];

        // Deduplicate case-insensitively so no 2 identical chapters ever exist
        const unique: string[] = [];
        const seen = new Set<string>();

        for (const chap of combined) {
            if (!chap || !chap.trim()) continue;
            const key = chap.trim().toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(chap.trim());
            }
        }

        return unique;
    }, [subject, grade, series, customChapters, hiddenPresetChapters]);

    const currentChapterTopics = useMemo(() => {
        if (!selectedChapter) return [];
        return customSubChapters
            .filter(c => c.chapter && c.chapter.trim().toLowerCase() === selectedChapter.trim().toLowerCase() && isSameSubjectCode(c.subject, subject) && c.grade === grade && c.series === series)
            .sort((a, b) => {
                const orderA = typeof a.order === 'number' ? a.order : undefined;
                const orderB = typeof b.order === 'number' ? b.order : undefined;
                if (orderA !== undefined && orderB !== undefined) {
                    if (orderA !== orderB) return orderA - orderB;
                } else if (orderA !== undefined) {
                    return -1;
                } else if (orderB !== undefined) {
                    return 1;
                }
                const getTime = (item: any) => {
                    if (item.createdAt?.seconds) return item.createdAt.seconds * 1000;
                    if (typeof item.createdAt === 'number') return item.createdAt;
                    if (item.createdAt instanceof Date) return item.createdAt.getTime();
                    return 0;
                };
                const timeA = getTime(a);
                const timeB = getTime(b);
                if (timeA !== timeB) return timeA - timeB;
                return (a.name || '').localeCompare(b.name || '');
            });
    }, [selectedChapter, subject, grade, series, customSubChapters]);

    const handleAddCustomChapter = async (name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        
        const exists = activeChapters.some(c => c.toLowerCase() === trimmed.toLowerCase());
        if (exists) {
            alert(`Chương bài "${trimmed}" đã tồn tại trên hệ thống!`);
            return;
        }

        try {
            await db.collection(`artifacts/${APP_ID}/public/data/custom_folders`).add({
                name: trimmed,
                subject,
                grade,
                series,
                creatorId: user.uid,
                creatorName: user.name,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert("Đã thêm thư mục/chương bài mới thành công!");
        } catch (e) {
            alert("Lỗi thêm thư mục: " + e);
        }
    };

    const handleDeleteSingleChapter = async (chapName: string) => {
        if (!confirm(`Bạn có chắc chắn muốn xóa chương "${chapName}" và tất cả các bài học thuộc chương này?`)) return;
        try {
            // 1. Xóa các thư mục tự tạo có cùng tên
            const customMatches = customChapters.filter(c => 
                c.name && c.name.trim().toLowerCase() === chapName.trim().toLowerCase() &&
                isSameSubjectCode(c.subject, subject) && c.grade === grade && c.series === series
            );
            for (const item of customMatches) {
                await db.doc(`artifacts/${APP_ID}/public/data/custom_folders/${item.id}`).delete();
            }

            // 2. Ẩn khỏi các chương mặc định nếu có trong cấu hình
            const defaultChapters = SUBJECT_CHAPTERS[subject]?.[grade]?.[series] || [
                "Chương 1: Kiến thức cơ bản và ôn tập đầu năm",
                "Chương 2: Nội dung học tập trọng tâm Học kỳ 1",
                "Chương 3: Đề ôn tập giữa học kỳ 1",
                "Chương 4: Đề ôn tập học kỳ 1",
                "Chương 5: Nội dung học tập trọng tâm Học kỳ 2",
                "Chương 6: Đề ôn tập giữa học kỳ 2",
                "Chương 7: Đề ôn tập học kỳ 2",
                "Ôn tập và kiểm tra tổng hợp cuối năm"
            ];
            const isDefault = defaultChapters.some(c => c.trim().toLowerCase() === chapName.trim().toLowerCase());
            if (isDefault) {
                await db.collection(`artifacts/${APP_ID}/public/data/hidden_preset_chapters`).add({
                    chapterName: chapName.trim(),
                    subject,
                    grade,
                    series,
                    deletedBy: user.uid,
                    deletedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }

            // 3. Xóa các bài học (sub-chapters) thuộc chương này
            const matchingSubChapters = customSubChapters.filter(s => 
                s.chapter && s.chapter.trim().toLowerCase() === chapName.trim().toLowerCase() &&
                isSameSubjectCode(s.subject, subject) && s.grade === grade && s.series === series
            );
            for (const sub of matchingSubChapters) {
                await db.doc(`artifacts/${APP_ID}/public/data/custom_sub_chapters/${sub.id}`).delete();
            }

            alert(`Đã xóa chương "${chapName}" thành công!`);
            if (selectedChapter === chapName) {
                setSelectedChapter(null);
                setSelectedTopic(null);
            }
        } catch (err: any) {
            alert("Lỗi khi xóa chương: " + (err?.message || err));
        }
    };

    const handleDeleteAllCustomChapters = async () => {
        if (user.role !== 'admin') return;
        const subName = SUBJECTS.find(s => s.id === subject)?.name || subject;
        if (confirm(`⚠️ BẠN CÓ CHẮC CHẮN MUỐN XÓA TOÀN BỘ TẤT CẢ CÁC CHƯƠNG BÀI HIỆN CÓ CỦA LỚP ${grade} - MÔN ${subName}?\n\nThao tác này sẽ xóa tất cả các chương bài (chương mặc định & tự tạo) cũng như danh sách bài học thuộc lớp này.`)) {
            try {
                // 1. Xóa tất cả custom_folders cho lớp & môn học này
                const foldersSnap = await db.collection(`artifacts/${APP_ID}/public/data/custom_folders`)
                    .where("subject", "==", subject)
                    .where("grade", "==", grade)
                    .where("series", "==", series)
                    .get();
                if (!foldersSnap.empty) {
                    const batch1 = db.batch();
                    foldersSnap.docs.forEach(doc => batch1.delete(doc.ref));
                    await batch1.commit();
                }

                // 2. Xóa tất cả custom_sub_chapters cho lớp & môn học này
                const subSnap = await db.collection(`artifacts/${APP_ID}/public/data/custom_sub_chapters`)
                    .where("subject", "==", subject)
                    .where("grade", "==", grade)
                    .where("series", "==", series)
                    .get();
                if (!subSnap.empty) {
                    const batch2 = db.batch();
                    subSnap.docs.forEach(doc => batch2.delete(doc.ref));
                    await batch2.commit();
                }

                // 3. Đánh dấu ẩn tất cả các chương mặc định của lớp & môn học này
                const defaultChapters = SUBJECT_CHAPTERS[subject]?.[grade]?.[series] || [
                    "Chương 1: Kiến thức cơ bản và ôn tập đầu năm",
                    "Chương 2: Nội dung học tập trọng tâm Học kỳ 1",
                    "Chương 3: Đề ôn tập giữa học kỳ 1",
                    "Chương 4: Đề ôn tập học kỳ 1",
                    "Chương 5: Nội dung học tập trọng tâm Học kỳ 2",
                    "Chương 6: Đề ôn tập giữa học kỳ 2",
                    "Chương 7: Đề ôn tập học kỳ 2",
                    "Ôn tập và kiểm tra tổng hợp cuối năm"
                ];

                const batch3 = db.batch();
                for (const chap of defaultChapters) {
                    const newRef = db.collection(`artifacts/${APP_ID}/public/data/hidden_preset_chapters`).doc();
                    batch3.set(newRef, {
                        chapterName: chap.trim(),
                        subject,
                        grade,
                        series,
                        deletedBy: user.uid,
                        deletedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                await batch3.commit();

                alert("✅ Đã xóa toàn bộ các chương bài thành công!");
                setSelectedChapter(null);
                setSelectedTopic(null);
            } catch (err: any) {
                alert("❌ Lỗi khi xóa các chương: " + (err?.message || err));
            }
        }
    };

    const handleAddCustomTopic = async (name: string) => {
        if (!selectedChapter) return;
        const trimmed = name.trim();
        if (!trimmed) return;

        const exists = currentChapterTopics.some(t => t.name && t.name.toLowerCase() === trimmed.toLowerCase());
        if (exists) {
            alert(`Bài "${trimmed}" đã tồn tại trong chương này!`);
            return;
        }

        try {
            await db.collection(`artifacts/${APP_ID}/public/data/custom_sub_chapters`).add({
                name: trimmed,
                chapter: selectedChapter,
                subject,
                grade,
                series,
                creatorId: user.uid,
                creatorName: user.name,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert("Đã thêm bài mới thành công!");
        } catch (e) {
            alert("Lỗi thêm bài: " + e);
        }
    };

    const handleMoveTopicOrder = async (index: number, direction: 'up' | 'down') => {
        if (user.role !== 'admin') return;
        if (index < 0 || index >= currentChapterTopics.length) return;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= currentChapterTopics.length) return;

        const newTopics = [...currentChapterTopics];
        const temp = newTopics[index];
        newTopics[index] = newTopics[targetIndex];
        newTopics[targetIndex] = temp;

        try {
            const batch = db.batch();
            newTopics.forEach((top, idx) => {
                const ref = db.doc(`artifacts/${APP_ID}/public/data/custom_sub_chapters/${top.id}`);
                batch.update(ref, { order: idx });
            });
            await batch.commit();
        } catch (err: any) {
            alert("Lỗi khi cập nhật thứ tự bài: " + (err?.message || err));
        }
    };

    const handleEditTopicName = async (topicItem: any) => {
        if (!isAdmin && topicItem.creatorId !== user.uid) return;
        const oldName = topicItem.name;
        const newName = prompt("Nhập tên mới cho bài học:", oldName);
        if (!newName || !newName.trim() || newName.trim() === oldName) return;

        const trimmed = newName.trim();
        const exists = currentChapterTopics.some(t => t.id !== topicItem.id && t.name && t.name.trim().toLowerCase() === trimmed.toLowerCase());
        if (exists) {
            alert(`Bài "${trimmed}" đã tồn tại trong chương này!`);
            return;
        }

        try {
            await db.doc(`artifacts/${APP_ID}/public/data/custom_sub_chapters/${topicItem.id}`).update({
                name: trimmed,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Update matching resources in math_resources_v2
            const resSnap = await db.collection(`artifacts/${APP_ID}/public/data/math_resources_v2`)
                .where("chapter", "==", topicItem.chapter)
                .where("subChapter", "==", oldName)
                .where("subject", "==", topicItem.subject)
                .where("grade", "==", topicItem.grade)
                .where("series", "==", topicItem.series)
                .get();

            if (!resSnap.empty) {
                const batch = db.batch();
                resSnap.docs.forEach(doc => {
                    batch.update(doc.ref, { subChapter: trimmed });
                });
                await batch.commit();
            }

            if (selectedTopic === oldName) {
                setSelectedTopic(trimmed);
            }
            alert(`Đã đổi tên bài thành "${trimmed}" thành công!`);
        } catch (err: any) {
            alert("Lỗi khi chỉnh sửa tên bài: " + (err?.message || err));
        }
    };

    // Excel Import / Export State
    const [isImportingExcel, setIsImportingExcel] = useState(false);
    const [importStatus, setImportStatus] = useState('');
    const excelFileInputRef = useRef<HTMLInputElement>(null);

    const normalizeSubject = (val: string) => {
        return normalizeSubjectCode(val);
    };

    const normalizeGrade = (val: string) => {
        if (!val) return '12';
        const digits = val.toString().replace(/\D/g, '');
        if (digits && Number(digits) >= 1 && Number(digits) <= 12) return digits;
        return '12';
    };

    const normalizeSeries = (val: string) => {
        if (!val) return 'Ket Noi';
        const s = val.trim().toLowerCase();
        if (s.includes('cánh diều') || s.includes('canh dieu')) return 'Canh Dieu';
        if (s.includes('chân trời') || s.includes('chan troi')) return 'Chan Troi';
        return 'Ket Noi';
    };

    const normalizeCategory = (val: string) => {
        if (!val) return 'exam';
        const c = val.trim().toLowerCase();
        if (c.includes('giáo án') || c.includes('lesson_plan') || c.includes('kế hoạch')) return 'lesson_plan';
        if (c.includes('bài giảng') || c.includes('lesson') || c.includes('slide')) return 'lesson';
        if (c.includes('tài liệu') || c.includes('document')) return 'document';
        return 'exam';
    };

    const handleDownloadSampleExcel = () => {
        const sampleRows = [
            {
                "Môn học": "Toán",
                "Lớp": "12",
                "Bộ sách": "Ket Noi",
                "Chương": "Chương 1: Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số",
                "Tên bài": "Bài 1: Tính đơn điệu và cực trị của hàm số",
                "Loại học liệu": "Đề thi",
                "Tên học liệu": "Đề kiểm tra giữa học kỳ 1 Toán 12 (Bài 1)",
                "Link đề": "https://drive.google.com/file/d/sample_de_toan/view",
                "Link đáp án": "https://drive.google.com/file/d/sample_dapan_toan/view",
                "Giá xu": 0,
                "Năm học": "2025 - 2026"
            },
            {
                "Môn học": "Toán",
                "Lớp": "12",
                "Bộ sách": "Ket Noi",
                "Chương": "Chương 1: Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số",
                "Tên bài": "Bài 2: Giá trị lớn nhất và giá trị nhỏ nhất của hàm số",
                "Loại học liệu": "Giáo án",
                "Tên học liệu": "Kế hoạch bài dạy (Giáo án) Bài 2",
                "Link đề": "https://drive.google.com/file/d/sample_giao_an/view",
                "Link đáp án": "",
                "Giá xu": 0,
                "Năm học": "2025 - 2026"
            },
            {
                "Môn học": "Vật lý",
                "Lớp": "11",
                "Bộ sách": "Ket Noi",
                "Chương": "Chương 1: Dao động",
                "Tên bài": "Bài 1: Dao động điều hòa",
                "Loại học liệu": "Bài giảng",
                "Tên học liệu": "Slide Bài giảng Dao động điều hòa",
                "Link đề": "https://drive.google.com/file/d/sample_slide_ly/view",
                "Link đáp án": "",
                "Giá xu": 0,
                "Năm học": "2025 - 2026"
            },
            {
                "Môn học": "Địa lí",
                "Lớp": "12",
                "Bộ sách": "Ket Noi",
                "Chương": "Chương 1: Địa lí tự nhiên Việt Nam",
                "Tên bài": "Bài 1: Vị trí địa lý và phạm vi lãnh thổ",
                "Loại học liệu": "Đề thi",
                "Tên học liệu": "Đề kiểm tra giữa học kỳ 1 Địa lí 12",
                "Link đề": "https://drive.google.com/file/d/sample_de_dia/view",
                "Link đáp án": "",
                "Giá xu": 0,
                "Năm học": "2025 - 2026"
            }
        ];

        const worksheet = XLSX.utils.json_to_sheet(sampleRows);
        worksheet['!cols'] = [
            { wch: 12 },
            { wch: 8 },
            { wch: 12 },
            { wch: 48 },
            { wch: 42 },
            { wch: 15 },
            { wch: 45 },
            { wch: 45 },
            { wch: 45 },
            { wch: 10 },
            { wch: 14 }
        ];

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Chuong_Va_Bai");
        XLSX.writeFile(workbook, "Mau_Nhap_Chuong_Bai_HocLieu.xlsx");
    };

    const handleImportExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setIsImportingExcel(true);
        setImportStatus("Đang đọc tệp Excel...");

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            if (!sheetName) {
                alert("Tệp Excel không chứa trang tính nào!");
                setIsImportingExcel(false);
                return;
            }

            const worksheet = workbook.Sheets[sheetName];
            const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

            if (!jsonData || jsonData.length === 0) {
                alert("Trang tính Excel không có dữ liệu!");
                setIsImportingExcel(false);
                return;
            }

            const foldersSnap = await db.collection(`artifacts/${APP_ID}/public/data/custom_folders`).get();
            const existingFolders: any[] = foldersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const subSnap = await db.collection(`artifacts/${APP_ID}/public/data/custom_sub_chapters`).get();
            const existingSubChapters: any[] = subSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const hiddenSnap = await db.collection(`artifacts/${APP_ID}/public/data/hidden_preset_chapters`).get();
            const existingHiddenPreset: any[] = hiddenSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const resSnap = await db.collection(`artifacts/${APP_ID}/public/data/math_resources_v2`).get();
            const existingResources: any[] = resSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            let addedChaptersCount = 0;
            let addedSubChaptersCount = 0;
            let addedResourcesCount = 0;

            const getVal = (row: any, keys: string[]) => {
                for (const key of Object.keys(row)) {
                    const kClean = key.trim().toLowerCase();
                    for (const targetKey of keys) {
                        if (kClean === targetKey.toLowerCase() || kClean.includes(targetKey.toLowerCase())) {
                            const val = row[key];
                            if (val !== undefined && val !== null) return String(val).trim();
                        }
                    }
                }
                return '';
            };

            for (let i = 0; i < jsonData.length; i++) {
                const row = jsonData[i];
                setImportStatus(`Đang nhập dòng ${i + 1}/${jsonData.length}...`);

                const rawSubject = getVal(row, ['môn học', 'môn', 'subject']);
                const rawGrade = getVal(row, ['lớp', 'grade']);
                const rawSeries = getVal(row, ['bộ sách', 'series']);
                const rawCategory = getVal(row, ['loại học liệu', 'loại', 'category']);
                const rawChapter = getVal(row, ['chương', 'chapter', 'thư mục', 'folder']);
                const rawSubChapter = getVal(row, ['tên bài', 'đề mục bài', 'bài', 'đề mục', 'subchapter', 'topic', 'lesson']);
                const rawTitle = getVal(row, ['tên học liệu', 'tên tài liệu', 'tên đề', 'title']);
                const rawLinkDe = getVal(row, ['link đề', 'link nhúng', 'embedurl', 'originallink', 'link']);
                const rawLinkDapAn = getVal(row, ['link đáp án', 'sheeturl', 'resultlink', 'link giải']);
                const rawPrice = Number(getVal(row, ['giá xu', 'giá', 'price']) || 0);
                const rawSchoolYear = getVal(row, ['năm học', 'schoolyear']) || systemYear;

                if (!rawSubject && !rawChapter && !rawSubChapter && !rawTitle) continue;

                const normSubject = normalizeSubject(rawSubject || subject);
                const normGrade = normalizeGrade(rawGrade || grade);
                const normSeries = normalizeSeries(rawSeries || series);
                const normCategory = normalizeCategory(rawCategory || activeTab);

                // 1. Chapter (Thư mục / Chương bài)
                let targetChapterName = rawChapter ? rawChapter.trim() : '';

                if (rawChapter) {
                    const rawClean = rawChapter.trim();
                    const defaultChapters = SUBJECT_CHAPTERS[normSubject]?.[normGrade]?.[normSeries] || [
                        "Chương 1: Kiến thức cơ bản và ôn tập đầu năm",
                        "Chương 2: Nội dung học tập trọng tâm Học kỳ 1",
                        "Chương 3: Đề ôn tập giữa học kỳ 1",
                        "Chương 4: Đề ôn tập học kỳ 1",
                        "Chương 5: Nội dung học tập trọng tâm Học kỳ 2",
                        "Chương 6: Đề ôn tập giữa học kỳ 2",
                        "Chương 7: Đề ôn tập học kỳ 2",
                        "Ôn tập và kiểm tra tổng hợp cuối năm"
                    ];

                    const hiddenSet = new Set(
                        existingHiddenPreset
                            .filter((h: any) => isSameSubjectCode(h.subject, normSubject) && h.grade === normGrade && h.series === normSeries)
                            .map((h: any) => (h.chapterName || '').trim().toLowerCase())
                    );

                    const validDefaults = defaultChapters.filter(c => !hiddenSet.has(c.trim().toLowerCase()));

                    const stdMatch = validDefaults.find((c: string) => c.trim().toLowerCase() === rawClean.toLowerCase());

                    const folderMatch = existingFolders.find((f: any) => 
                        f.name && f.name.trim().toLowerCase() === rawClean.toLowerCase() &&
                        isSameSubjectCode(f.subject, normSubject) &&
                        f.grade === normGrade &&
                        f.series === normSeries
                    );

                    if (stdMatch) {
                        targetChapterName = stdMatch;
                    } else if (folderMatch) {
                        targetChapterName = folderMatch.name;
                    } else {
                        const newFolderRef = await db.collection(`artifacts/${APP_ID}/public/data/custom_folders`).add({
                            name: rawClean,
                            subject: normSubject,
                            grade: normGrade,
                            series: normSeries,
                            creatorId: user.uid,
                            creatorName: user.name,
                            createdAt: firebase.firestore.Timestamp.fromDate(new Date(Date.now() + i * 100))
                        });
                        existingFolders.push({ id: newFolderRef.id, name: rawClean, subject: normSubject, grade: normGrade, series: normSeries });
                        targetChapterName = rawClean;
                        addedChaptersCount++;
                    }
                }

                // 2. SubChapter / Tên bài trong chương
                if (targetChapterName && rawSubChapter) {
                    const cleanSubName = rawSubChapter.trim();
                    const subExists = existingSubChapters.some((s: any) => 
                        s.name && s.name.trim().toLowerCase() === cleanSubName.toLowerCase() &&
                        s.chapter && s.chapter.trim().toLowerCase() === targetChapterName.toLowerCase() &&
                        isSameSubjectCode(s.subject, normSubject) &&
                        s.grade === normGrade &&
                        s.series === normSeries
                    );

                    if (!subExists) {
                        const rowTimestamp = firebase.firestore.Timestamp.fromDate(new Date(Date.now() + i * 100));
                        const newSubRef = await db.collection(`artifacts/${APP_ID}/public/data/custom_sub_chapters`).add({
                            name: cleanSubName,
                            chapter: targetChapterName,
                            subject: normSubject,
                            grade: normGrade,
                            series: normSeries,
                            creatorId: user.uid,
                            creatorName: user.name,
                            createdAt: rowTimestamp
                        });
                        existingSubChapters.push({ 
                            id: newSubRef.id, 
                            name: cleanSubName, 
                            chapter: targetChapterName, 
                            subject: normSubject, 
                            grade: normGrade, 
                            series: normSeries,
                            createdAt: rowTimestamp 
                        });
                        addedSubChaptersCount++;
                    }
                }

                // 3. Resource item (chỉ tạo nếu có Tên học liệu hoặc Link đề)
                if (rawTitle || rawLinkDe) {
                    const resTitle = rawTitle || (rawSubChapter ? `${rawSubChapter}` : targetChapterName);
                    const resExists = existingResources.some((r: any) => 
                        r.title && r.title.trim().toLowerCase() === resTitle.trim().toLowerCase() &&
                        (r.chapter || '').trim().toLowerCase() === (targetChapterName || '').trim().toLowerCase() &&
                        (r.subChapter || '').trim().toLowerCase() === (rawSubChapter || '').trim().toLowerCase() &&
                        isSameSubjectCode(r.subject, normSubject) &&
                        r.grade === normGrade &&
                        r.series === normSeries &&
                        r.category === normCategory
                    );

                    if (!resExists) {
                        const docData = {
                            title: resTitle,
                            originalLink: rawLinkDe,
                            embedUrl: rawLinkDe,
                            sheetUrl: rawLinkDapAn,
                            resultLink: rawLinkDapAn,
                            price: isNaN(rawPrice) ? 0 : rawPrice,
                            subject: normSubject,
                            grade: normGrade,
                            series: normSeries,
                            chapter: targetChapterName || null,
                            subChapter: rawSubChapter || null,
                            category: normCategory,
                            schoolYear: rawSchoolYear || systemYear,
                            userId: user.uid,
                            userName: user.name,
                            school: user.school || 'THPT Ba Sơn',
                            viewCount: 0,
                            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                        };

                        const newResRef = await db.collection(`artifacts/${APP_ID}/public/data/math_resources_v2`).add(docData);
                        existingResources.push({ id: newResRef.id, ...docData });
                        addedResourcesCount++;
                    }
                }
            }

            alert(`✅ Tải dữ liệu Excel thành công!\n\n• Số chương/thư mục mới: ${addedChaptersCount}\n• Số bài/đề mục mới: ${addedSubChaptersCount}\n• Số học liệu mới: ${addedResourcesCount}`);
            fetchData();
        } catch (err: any) {
            alert("❌ Lỗi khi tải dữ liệu Excel: " + (err?.message || err));
        } finally {
            setIsImportingExcel(false);
            setImportStatus('');
            if (event.target) event.target.value = '';
        }
    };

    
    // State cho Modal Thêm/Sửa
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingResource, setEditingResource] = useState<Resource | null>(null);

    const [newTitle, setNewTitle] = useState('');
    const [newOriginalLink, setNewOriginalLink] = useState('');
    const [newSheetUrl, setNewSheetUrl] = useState(''); 
    const [newPrice, setNewPrice] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [resourceToAssign, setResourceToAssign] = useState<Resource | null>(null);
    const [myClasses, setMyClasses] = useState<ClassData[]>([]);
    
    // Giao bài chi tiết
    const [selectedClassForAssign, setSelectedClassForAssign] = useState<ClassData | null>(null);
    const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
    const [classStudentProfiles, setClassStudentProfiles] = useState<UserProfile[]>([]);
    const [isLoadingProfiles, setIsLoadingProfiles] = useState(false);

    const availableYears = useMemo(() => {
        const baseYear = 2025;
        return [`${baseYear - 1} - ${baseYear}`, `${baseYear} - ${baseYear + 1}`, `${baseYear + 1} - ${baseYear + 2}`];
    }, []);

    const [selectedFilterYear, setSelectedFilterYear] = useState(systemYear);

    useEffect(() => { setSelectedFilterYear(systemYear); }, [systemYear]);

    const isTeacherOrAdmin = user.role === 'teacher' || user.role === 'admin';
    const isProTeacherOrAdmin = user.role === 'admin' || (user.role === 'teacher' && user.tier !== 'free');
    const isAdmin = user.role === 'admin';
    const canAddResources = isTeacherOrAdmin || !!user.canAddResources;
    const canAddFolders = isTeacherOrAdmin || !!user.canAddFolders;
    const hasInitiatedScan = useRef(false);

    const normalizeResource = useCallback((docData: any, sourceAppId: string, collectionName: string = 'math_resources_v2'): Resource => {
        const rawSchool = docData.school || 'THPT Ba Sơn';
        return {
            id: docData.id || Math.random().toString(36).substr(2, 9),
            title: docData.title || docData.name || 'Tài liệu không tên',
            embedUrl: docData.embedUrl || docData.url || docData.link || '',
            sheetUrl: docData.sheetUrl || docData.resultLink || '',
            downloadUrl: docData.downloadUrl || '',
            originalLink: docData.originalLink || '',
            resultLink: docData.resultLink || '',
            price: docData.price || 0,
            category: docData.category || 'exam',
            grade: docData.grade || '12',
            series: docData.series || 'Ket Noi',
            chapter: docData.chapter || null,
            subChapter: docData.subChapter || docData.topic || null,
            subject: docData.subject || 'Toan',
            schoolYear: docData.schoolYear || '2025 - 2026',
            userId: docData.userId || 'system',
            userName: docData.userName || 'Ban chuyên môn',
            school: (rawSchool === 'Hệ thống' || !rawSchool) ? 'THPT Ba Sơn' : rawSchool,
            viewCount: docData.viewCount || 0,
            createdAt: docData.createdAt || { seconds: Date.now() / 1000 },
            _appSource: sourceAppId,
            _collection: collectionName
        } as any;
    }, []);

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        const docMap: Record<string, Resource[]> = {};
        db.collection(`artifacts/${APP_ID}/public/data/math_resources_v2`).onSnapshot(snap => {
            docMap[APP_ID] = snap.docs.map(d => normalizeResource({ id: d.id, ...d.data() }, APP_ID, 'math_resources_v2'));
            mergeAndSet(docMap);
        });
        const scanPromises = LEGACY_APP_IDS.map(async (aid) => {
            for (const col of POTENTIAL_COLLECTIONS) {
                try {
                    const snap = await db.collection(`artifacts/${aid}/public/data/${col}`).get();
                    if (!snap.empty) {
                        const legacyData = snap.docs.map(d => normalizeResource({ id: d.id, ...d.data() }, aid, col));
                        if (!docMap[aid]) docMap[aid] = [];
                        docMap[aid].push(...legacyData);
                    }
                } catch (e) {}
            }
            mergeAndSet(docMap);
        });
        await Promise.all(scanPromises);
        setIsLoading(false);
        function mergeAndSet(map: Record<string, Resource[]>) {
            const all: Resource[] = [];
            const seen = new Set<string>();
            Object.values(map).forEach(list => {
                list.forEach(item => {
                    const key = (item.embedUrl || item.id) + item.title;
                    if (!seen.has(key) && (item.embedUrl || item.downloadUrl || item.originalLink)) { seen.add(key); all.push(item); }
                });
            });
            setResources(all);
        }
    }, [normalizeResource]);

    useEffect(() => { if (!hasInitiatedScan.current) { fetchData(); hasInitiatedScan.current = true; } }, [fetchData]);

    useEffect(() => {
        if (isTeacherOrAdmin) {
            const query = user.role === 'admin' ? db.collection(`artifacts/${APP_ID}/public/data/classes`) : db.collection(`artifacts/${APP_ID}/public/data/classes`).where('teacherId', '==', user.uid);
            query.onSnapshot(snap => { setMyClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassData))); });
        }
    }, [user, isTeacherOrAdmin]);

    // Ghi nhận lượt bấm làm bài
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

    const handleOpenResource = async (e: React.MouseEvent<HTMLAnchorElement>, res: Resource) => {
        const isFreeUser = user.role === 'student' && (!user.tier || user.tier === 'free');
        if (isFreeUser) {
            const quota = user.quotaUsed || {};
            const learned = quota.learnedResources || [];
            
            if (!learned.includes(res.id) && learned.length >= 20) {
                e.preventDefault();
                alert("Tài khoản miễn phí chỉ được học tối đa 20 bài ở mục Học liệu. Vui lòng nâng cấp lên tài khoản VIP để tiếp tục học không giới hạn!");
                return;
            }
            
            if (!learned.includes(res.id)) {
                try {
                    const newLearned = [...learned, res.id];
                    const userSource = user._appSource || APP_ID;
                    await db.doc(`artifacts/${userSource}/public/data/system_users/${user.uid}`).set({
                        quotaUsed: {
                            ...quota,
                            learnedResources: newLearned
                        }
                    }, { merge: true });
                } catch (err) {
                    console.error("Error updating learned resources:", err);
                }
            }
        }
        handleTrackAttempt(res);
    };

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
        if (!resourceToAssign || !selectedClassForAssign) return;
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
                    resourceId: resourceToAssign.id,
                    resourceTitle: resourceToAssign.title,
                    teacherId: user.uid,
                    teacherName: user.name,
                    assignedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    status: 'active'
                });
            });
            await batch.commit();
            alert(`Đã giao bài thành công cho ${targets.length === selectedClassForAssign.students.length ? 'Cả lớp' : targets.length + ' học sinh'}!`);
            handleCloseAssign();
        } catch (e) { alert("Lỗi: " + e); }
    };

    const handleCloseAssign = () => {
        setShowAssignModal(false);
        setResourceToAssign(null);
        setSelectedClassForAssign(null);
        setSelectedStudents([]);
    };

    const toggleStudentSelection = (uid: string) => {
        setSelectedStudents(prev => prev.includes(uid) ? prev.filter(i => i !== uid) : [...prev, uid]);
    };

    const openAddModal = (cat?: 'exam' | 'lesson_plan' | 'lesson') => {
        if (cat) setActiveTab(cat);
        setEditingResource(null); setNewTitle(''); setNewOriginalLink(''); setNewSheetUrl(''); setNewPrice(0); setNewSubChapter(selectedTopic || ''); setShowAddModal(true);
    };

    const openEditModal = (res: Resource) => {
        setEditingResource(res); setNewTitle(res.title); setNewOriginalLink(res.originalLink || res.embedUrl || ''); setNewSheetUrl(res.sheetUrl || res.resultLink || ''); setNewPrice(res.price); setNewSubChapter((res as any).subChapter || ''); setShowAddModal(true);
    };

    const handleSaveResource = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedChapter && !editingResource) { alert("Vui lòng chọn một chương bài!"); return; }
        setIsSubmitting(true);
        try {
            const docData = {
                title: newTitle, originalLink: newOriginalLink, embedUrl: newOriginalLink, sheetUrl: newSheetUrl, resultLink: newSheetUrl,
                price: Number(newPrice), subject, grade, series, chapter: editingResource ? editingResource.chapter : selectedChapter,
                subChapter: newSubChapter || null,
                category: editingResource ? editingResource.category : activeTab, schoolYear: editingResource ? editingResource.schoolYear : systemYear,
                userId: user.uid, userName: user.name, school: user.school || 'THPT Ba Sơn', 
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            if (editingResource) {
                const sourceId = (editingResource as any)._appSource || APP_ID;
                const collection = (editingResource as any)._collection || 'math_resources_v2';
                await db.doc(`artifacts/${sourceId}/public/data/${collection}/${editingResource.id}`).set(docData, { merge: true });
            } else {
                await db.collection(`artifacts/${APP_ID}/public/data/math_resources_v2`).add({ ...docData, viewCount: 0, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
            }
            setShowAddModal(false); alert("Thành công!");
            fetchData();
        } catch (err) { alert("Lỗi: " + err); } finally { setIsSubmitting(false); }
    };

    const handleDeleteResource = async (res: Resource) => {
        if (!confirm("Bạn có chắc chắn muốn xóa học liệu này?")) return;
        try {
            const source = (res as any)._appSource || APP_ID;
            const collection = (res as any)._collection || 'math_resources_v2';
            await db.doc(`artifacts/${source}/public/data/${collection}/${res.id}`).delete();
            alert("Đã xóa học liệu!");
            fetchData();
        } catch (e) { alert("Lỗi xóa: " + e); }
    };

    const handleCopyLink = (link: string) => { 
        if (!link) { alert("Không có liên kết để sao chép!"); return; }
        navigator.clipboard.writeText(link); 
        alert("Đã sao chép liên kết đề!"); 
    };

    const formatDate = (timestamp: any) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('vi-VN');
    };

    const getUploaderName = (res: Resource) => {
        if (res.userId === 'admin' || res.userId === 'system' || res.userName === 'Ban chuyên môn' || res.userName === 'Hệ thống') {
            return "Nông Xuân Khánh";
        }
        return res.userName || "Nông Xuân Khánh";
    };

    const filteredList = useMemo(() => {
        return resources.filter(r => {
            if (!isSameSubjectCode(r.subject, subject) || r.grade !== grade || r.category !== activeTab) return false;
            if (selectedChapter && r.chapter !== selectedChapter) return false;
            if (selectedTopic && (r as any).subChapter !== selectedTopic) return false;
            if (resourceSearch && !r.title.toLowerCase().includes(resourceSearch.toLowerCase())) return false;
            return true;
        }).sort((a, b) => {
            const timeA = a.createdAt?.seconds || (typeof a.createdAt === 'number' ? a.createdAt : 0);
            const timeB = b.createdAt?.seconds || (typeof b.createdAt === 'number' ? b.createdAt : 0);
            if (timeA !== timeB) return timeA - timeB; // Càng thêm sau càng ở PHÍA DƯỚI!
            return (a.id || '').localeCompare(b.id || '');
        });
    }, [resources, subject, grade, activeTab, resourceSearch, selectedChapter, selectedTopic]);



    return (
        <div className="space-y-4 animate-fade-in pb-20">
            <div className="bg-white p-1.5 rounded-xl shadow-sm border border-slate-200 overflow-x-auto no-scrollbar flex gap-1">
                {SUBJECTS.map(sub => (<button key={sub.id} onClick={() => { setSubject(sub.id); setSelectedChapter(null); }} className={`px-5 py-2.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${subject === sub.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>{sub.name}</button>))}
            </div>
            
            <div className="flex flex-col lg:flex-row gap-3">
                <div className="flex bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm overflow-x-auto no-scrollbar gap-1 shrink-0">
                    {[
                        { id: 'tiu_hoc', label: 'Tiểu học' },
                        { id: 'thcs', label: 'THCS' },
                        { id: 'thpt', label: 'THPT' }
                    ].map(lvl => (
                        <button
                            key={lvl.id}
                            onClick={() => {
                                setLevel(lvl.id as any);
                                setSelectedChapter(null);
                            }}
                            className={`px-4 py-2 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${level === lvl.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                        >
                            {lvl.label}
                        </button>
                    ))}
                </div>
                
                <div className="flex-1 flex bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm overflow-x-auto no-scrollbar gap-1">
                    {gradesForLevel.map(g => (
                        <button
                            key={g}
                            onClick={() => {
                                setGrade(g);
                                setSelectedChapter(null);
                            }}
                            className={`flex-1 py-2 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all ${grade === g ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-600'}`}
                        >
                            Lớp {g}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden min-h-[500px] flex flex-col">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/30 flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                        {selectedChapter && (
                            <button 
                                onClick={() => {
                                    setSelectedChapter(null);
                                }} 
                                className="p-2 hover:bg-white rounded-xl text-slate-400 border border-slate-200"
                            >
                                <ArrowLeft size={18}/>
                            </button>
                        )}
                        <h2 className="text-[14px] font-black text-slate-900">
                            {selectedChapter ? selectedChapter : 'Danh mục chương bài'}
                        </h2>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <input
                            type="file"
                            ref={excelFileInputRef}
                            accept=".xlsx,.xls,.csv"
                            onChange={handleImportExcel}
                            className="hidden"
                        />
                        {(isAdmin || isTeacherOrAdmin) && (
                            <>
                                <button
                                    onClick={handleDownloadSampleExcel}
                                    className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer shadow-sm"
                                    title="Tải tệp Excel mẫu để chuẩn bị dữ liệu Môn, Lớp, Chương, Bài, Học liệu"
                                >
                                    <Download size={14} className="text-slate-600" />
                                    <span>Tải Excel mẫu</span>
                                </button>
                                <button
                                    onClick={() => excelFileInputRef.current?.click()}
                                    disabled={isImportingExcel}
                                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer shadow-sm disabled:opacity-60"
                                    title="Tải tệp Excel lên hệ thống"
                                >
                                    {isImportingExcel ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                    <span>{isImportingExcel ? 'Đang tải lên...' : 'Nhập từ Excel'}</span>
                                </button>
                            </>
                        )}
                        {selectedChapter && canAddFolders && (
                            <button
                                onClick={() => {
                                    const name = prompt("Nhập tên đề mục bài mới trong chương này:");
                                    if (name && name.trim()) {
                                        handleAddCustomTopic(name.trim());
                                    }
                                }}
                                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer shadow-sm"
                            >
                                <Plus size={14} />
                                Thêm đề mục bài
                            </button>
                        )}
                        {!selectedChapter && canAddFolders && (
                            <button
                                onClick={() => {
                                    const name = prompt("Nhập tên thư mục/chương bài mới của bạn:");
                                    if (name && name.trim()) {
                                        handleAddCustomChapter(name.trim());
                                    }
                                }}
                                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer shadow-sm"
                            >
                                <Plus size={14} />
                                Thêm thư mục riêng
                            </button>
                        )}
                        {!selectedChapter && isAdmin && (
                            <button
                                onClick={handleDeleteAllCustomChapters}
                                className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer shadow-sm"
                                title="Xóa tất cả các chương bài tự tạo/nhập từ Excel"
                            >
                                <Trash2 size={14} className="text-rose-600" />
                                <span>Xóa tất cả chương</span>
                            </button>
                        )}
                    </div>
                </div>
                {isImportingExcel && (
                    <div className="bg-emerald-50 border-b border-emerald-100 text-emerald-800 text-xs font-bold p-3 px-6 flex items-center gap-3 animate-pulse">
                        <Loader2 size={16} className="animate-spin text-emerald-600 shrink-0" />
                        <span>{importStatus || "Đang xử lý nhập dữ liệu từ tệp Excel..."}</span>
                    </div>
                )}
                {!selectedChapter ? (
                    <div className="p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                        {activeChapters.length === 0 ? (
                            <div className="col-span-full py-16 text-center bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 p-8">
                                <Folder size={40} className="mx-auto text-slate-300 mb-3" />
                                <p className="text-sm font-bold text-slate-600">Chưa có chương bài nào cho lớp và môn học này.</p>
                                <p className="text-xs text-slate-400 mt-1">Bạn có thể bấm "Thêm thư mục riêng" hoặc tải tệp Excel để tạo chương mới.</p>
                            </div>
                        ) : (
                            activeChapters.map((chap, idx) => {
                                const customItem = customChapters.find(c => c.name && c.name.trim().toLowerCase() === chap.trim().toLowerCase() && c.subject === subject && c.grade === grade && c.series === series);
                                const canDelete = user.role === 'admin' || (customItem && customItem.creatorId === user.uid);
                                return (
                                    <div key={idx} className="relative group flex items-stretch">
                                        <button 
                                            onClick={() => { setSelectedChapter(chap); }} 
                                            className="w-full text-left bg-white/80 backdrop-blur-sm border border-slate-200 p-7 rounded-[32px] hover:border-blue-500 hover:bg-white hover:shadow-xl transition-all flex items-center gap-6 relative overflow-hidden pr-14 cursor-pointer min-h-[110px]"
                                        >
                                            <div className="w-14 h-14 bg-slate-50 border border-slate-100 shadow-sm text-slate-400 rounded-[22px] flex items-center justify-center z-10 group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                                                <Folder size={22} />
                                            </div>
                                            <span className="text-[14px] font-bold text-slate-900 leading-snug group-hover:text-blue-700 z-10">
                                                {chap}
                                            </span>
                                        </button>
                                        {canDelete && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    e.preventDefault();
                                                    handleDeleteSingleChapter(chap);
                                                }}
                                                className="absolute top-4 right-4 z-20 text-rose-500 hover:text-rose-700 p-2 bg-white/95 border border-slate-200 rounded-xl shadow-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-rose-50"
                                                title="Xóa chương này"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col">
                        <div className="flex border-b border-slate-100 bg-white p-2 justify-between items-center">
                            <div className="flex-1 flex gap-2">
                                {[{ id: 'exam', label: 'Đề thi' }, { id: 'lesson_plan', label: 'Giáo án' }, { id: 'lesson', label: 'Bài giảng' }].map(tab => (
                                    <button 
                                        key={tab.id} 
                                        onClick={() => { setActiveTab(tab.id as any); }} 
                                        className={`flex-1 py-3.5 rounded-2xl text-[12px] font-bold transition-all cursor-pointer ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                            {canAddResources && (
                                <button 
                                    onClick={openAddModal} 
                                    className="bg-rose-600 text-white px-5 py-3 rounded-2xl font-bold text-[12px] flex items-center gap-2 shadow-lg ml-4 cursor-pointer hover:bg-rose-700 transition-all"
                                >
                                    <Plus size={18}/> Thêm
                                </button>
                            )}
                        </div>
                        <div className="p-6 md:p-8 space-y-5">
                            {/* Sub-topics / Thanh thả xuống chọn bài trong chương */}
                            {(currentChapterTopics.length > 0 || canAddFolders) && (
                                <div className="bg-slate-50/90 p-4.5 rounded-2xl border border-slate-200/90 space-y-3 mb-2 shadow-2xs">
                                    <div className="flex justify-between items-center flex-wrap gap-2">
                                        <div className="flex items-center gap-2">
                                            <Folder size={16} className="text-indigo-600" />
                                            <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider">
                                                Danh sách các bài trong chương ({currentChapterTopics.length})
                                            </h3>
                                        </div>
                                        {canAddFolders && (
                                            <button
                                                onClick={() => {
                                                    const name = prompt("Nhập tên bài mới trong chương:");
                                                    if (name && name.trim()) {
                                                        handleAddCustomTopic(name.trim());
                                                    }
                                                }}
                                                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg transition-all"
                                            >
                                                <Plus size={13} /> Thêm bài mới
                                            </button>
                                        )}
                                    </div>

                                    {/* Thanh thả xuống (Dropdown Select) các bài theo thứ tự */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative flex-1">
                                            <select
                                                value={selectedTopic || "ALL"}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setSelectedTopic(val === "ALL" ? null : val);
                                                }}
                                                className="w-full appearance-none bg-white border border-slate-300 hover:border-indigo-400 text-slate-800 font-bold text-[13px] px-4 py-3 pr-10 rounded-xl shadow-2xs outline-none transition-all cursor-pointer focus:ring-2 focus:ring-indigo-500/20"
                                            >
                                                <option value="ALL">📋 Tất cả các bài trong chương ({currentChapterTopics.length} bài)</option>
                                                {currentChapterTopics.map((top, idx) => (
                                                    <option key={top.id} value={top.name}>
                                                        {idx + 1}. {top.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        </div>

                                        {(isAdmin || currentChapterTopics.some(t => t.name === selectedTopic && (isAdmin || t.creatorId === user.uid))) && selectedTopic && (
                                            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-300 shadow-2xs shrink-0">
                                                {(() => {
                                                    const currentTopicObj = currentChapterTopics.find(t => t.name === selectedTopic);
                                                    if (!currentTopicObj) return null;
                                                    return (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleEditTopicName(currentTopicObj)}
                                                            className="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1 transition-all cursor-pointer border-r border-slate-200 pr-2 mr-0.5"
                                                            title="Sửa tên bài học này"
                                                        >
                                                            <Edit3 size={14} />
                                                            <span className="hidden md:inline text-[11px]">Sửa tên bài</span>
                                                        </button>
                                                    );
                                                })()}
                                                {isAdmin && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={currentChapterTopics.findIndex(t => t.name === selectedTopic) <= 0}
                                                            onClick={() => {
                                                                const idx = currentChapterTopics.findIndex(t => t.name === selectedTopic);
                                                                if (idx > 0) handleMoveTopicOrder(idx, 'up');
                                                            }}
                                                            className="px-2 py-1.5 text-xs font-bold text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg disabled:opacity-30 flex items-center gap-1 transition-all cursor-pointer"
                                                            title="Đẩy bài này lên vị trí trước"
                                                        >
                                                            <ArrowUp size={14} />
                                                            <span className="hidden md:inline text-[11px]">Đẩy lên</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={currentChapterTopics.findIndex(t => t.name === selectedTopic) === -1 || currentChapterTopics.findIndex(t => t.name === selectedTopic) >= currentChapterTopics.length - 1}
                                                            onClick={() => {
                                                                const idx = currentChapterTopics.findIndex(t => t.name === selectedTopic);
                                                                if (idx >= 0 && idx < currentChapterTopics.length - 1) handleMoveTopicOrder(idx, 'down');
                                                            }}
                                                            className="px-2 py-1.5 text-xs font-bold text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg disabled:opacity-30 flex items-center gap-1 transition-all cursor-pointer"
                                                            title="Đẩy bài này xuống vị trí sau"
                                                        >
                                                            <ArrowDown size={14} />
                                                            <span className="hidden md:inline text-[11px]">Đẩy xuống</span>
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        )}

                                        <button
                                            onClick={() => setIsTopicListExpanded(!isTopicListExpanded)}
                                            className={`px-3.5 py-3 rounded-xl border text-[12px] font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                                                isTopicListExpanded 
                                                    ? 'bg-indigo-600 text-white border-indigo-600' 
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                            }`}
                                            title="Mở rộng / Thu gọn danh sách chi tiết các bài"
                                        >
                                            <List size={15} />
                                            <span className="hidden sm:inline">{isTopicListExpanded ? 'Thu gọn bài' : 'Xem danh sách bài'}</span>
                                        </button>
                                    </div>

                                    {/* Danh sách các bài dạng hàng dọc khi người dùng mở rộng */}
                                    {isTopicListExpanded && (
                                        <div className="flex flex-col gap-2 pt-2 border-t border-slate-200/80 animate-fade-in">
                                            <button
                                                onClick={() => setSelectedTopic(null)}
                                                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13px] font-bold transition-all cursor-pointer flex items-center justify-between border ${
                                                    selectedTopic === null 
                                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs' 
                                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100/80'
                                                }`}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <span className={`w-2 h-2 rounded-full ${selectedTopic === null ? 'bg-white' : 'bg-indigo-500'}`}></span>
                                                    Tất cả các bài trong chương
                                                </span>
                                                <span className={`text-[11px] font-medium ${selectedTopic === null ? 'text-indigo-100' : 'text-slate-500'}`}>
                                                    Hiển thị tất cả
                                                </span>
                                            </button>

                                            {currentChapterTopics.map((top, idx) => {
                                                const isSelected = selectedTopic === top.name;
                                                const canDelete = isAdmin || top.creatorId === user.uid;
                                                return (
                                                    <div
                                                        key={top.id}
                                                        onClick={() => setSelectedTopic(isSelected ? null : top.name)}
                                                        className={`w-full p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                                                            isSelected
                                                                ? 'bg-indigo-50/90 border-indigo-400 ring-1 ring-indigo-400 shadow-2xs'
                                                                : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                                            <span className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 ${
                                                                isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700'
                                                            }`}>
                                                                {idx + 1}
                                                            </span>
                                                            <span className={`text-[13px] font-bold truncate ${
                                                                isSelected ? 'text-indigo-950 font-black' : 'text-slate-700 group-hover:text-slate-900'
                                                            }`}>
                                                                {top.name}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-2 shrink-0">
                                                            {isSelected && (
                                                                <span className="bg-indigo-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                                                                    Đang chọn
                                                                </span>
                                                            )}
                                                            {isAdmin && (
                                                                <div className="flex items-center gap-0.5 bg-slate-100/80 p-0.5 rounded-lg border border-slate-200/80" onClick={e => e.stopPropagation()}>
                                                                    <button
                                                                        type="button"
                                                                        disabled={idx === 0}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleMoveTopicOrder(idx, 'up');
                                                                        }}
                                                                        className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-white rounded disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all"
                                                                        title="Đẩy bài này lên trên"
                                                                    >
                                                                        <ArrowUp size={14} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={idx === currentChapterTopics.length - 1}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleMoveTopicOrder(idx, 'down');
                                                                        }}
                                                                        className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-white rounded disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all"
                                                                        title="Đẩy bài này xuống dưới"
                                                                    >
                                                                        <ArrowDown size={14} />
                                                                    </button>
                                                                </div>
                                                            )}
                                                            {canDelete && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleEditTopicName(top);
                                                                    }}
                                                                    className="text-slate-400 hover:text-indigo-600 p-1.5 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                                                    title="Sửa tên bài"
                                                                >
                                                                    <Edit3 size={14} />
                                                                </button>
                                                            )}
                                                            {canDelete && (
                                                                <button
                                                                    onClick={async (e) => {
                                                                        e.stopPropagation();
                                                                        if (confirm(`Xóa bài "${top.name}"?`)) {
                                                                            try {
                                                                                await db.doc(`artifacts/${APP_ID}/public/data/custom_sub_chapters/${top.id}`).delete();
                                                                                if (selectedTopic === top.name) setSelectedTopic(null);
                                                                            } catch (err) {
                                                                                alert("Lỗi: " + err);
                                                                            }
                                                                        }
                                                                    }}
                                                                    className="text-slate-400 hover:text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                                                    title="Xóa bài"
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Thông báo bài đang được chọn để chỉ hiện bài đó cho gọn */}
                                    {selectedTopic && (
                                        <div className="flex items-center justify-between bg-indigo-100/80 border border-indigo-200 px-3.5 py-2 rounded-xl text-indigo-950 text-xs font-bold shadow-2xs">
                                            <span className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
                                                Đang lọc riêng bài: <strong className="text-indigo-900">"{selectedTopic}"</strong>
                                            </span>
                                            <button
                                                onClick={() => setSelectedTopic(null)}
                                                className="text-indigo-700 hover:text-indigo-950 underline text-[11px] cursor-pointer font-bold"
                                            >
                                                Hiển thị tất cả bài
                                            </button>
                                        </div>
                                    )}
                                    {selectedTopic && canAddResources && (
                                        <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center justify-between flex-wrap gap-2 bg-indigo-50/60 p-3 rounded-xl">
                                            <span className="text-xs font-bold text-indigo-900">
                                                Thêm học liệu cho bài <strong>"{selectedTopic}"</strong>:
                                            </span>
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <button
                                                    onClick={() => openAddModal('exam')}
                                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                                    title="Thêm Đề thi cho bài này"
                                                >
                                                    <Plus size={12} /> Thêm Đề thi
                                                </button>
                                                <button
                                                    onClick={() => openAddModal('lesson_plan')}
                                                    className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                                    title="Thêm Giáo án cho bài này"
                                                >
                                                    <Plus size={12} /> Thêm Giáo án
                                                </button>
                                                <button
                                                    onClick={() => openAddModal('lesson')}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                                    title="Thêm Bài giảng cho bài này"
                                                >
                                                    <Plus size={12} /> Thêm Bài giảng
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <input 
                                type="text" 
                                placeholder="Tìm tài liệu..." 
                                className="w-full bg-slate-100/50 border border-slate-200 p-5 rounded-[24px] text-[14px] font-bold outline-none focus:border-blue-400 focus:bg-white transition-all" 
                                value={resourceSearch} 
                                onChange={e => setResourceSearch(e.target.value)} 
                            />
                            
                            <div className="space-y-4">
                                {filteredList.map(res => {
                                    const canManage = isAdmin || res.userId === user.uid;

                                    return (
                                        <div key={res.id} className="p-6 bg-white border border-slate-150 rounded-[28px] hover:border-blue-300 hover:shadow-md transition-all flex flex-col md:flex-row justify-between items-center gap-5 group shadow-sm relative overflow-hidden">
                                            <div className="flex items-center gap-5 flex-1 min-w-0">
                                                <div className="w-13 h-13 bg-slate-100 text-blue-600 rounded-[20px] flex items-center justify-center font-black text-xs shrink-0">
                                                    {(res.subject || 'M').charAt(0)}
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="text-[14px] font-bold text-slate-800 truncate leading-none mb-2">
                                                        {res.title}
                                                    </h4>
                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                                        {(res as any).subChapter && (
                                                            <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-md border border-indigo-100 flex items-center gap-1 shrink-0">
                                                                <Folder size={10} /> {(res as any).subChapter}
                                                            </span>
                                                        )}
                                                        <p className="text-[11px] text-slate-500 font-bold flex items-center gap-1">
                                                            <Users size={12} className="text-slate-300"/> 
                                                            {getUploaderName(res)}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                                                            <Calendar size={12} className="text-slate-300"/> 
                                                            {formatDate(res.createdAt)}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400 font-black uppercase tracking-widest">
                                                            {res.school}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap justify-end gap-2.5 shrink-0 w-full md:w-auto">
                                                {isTeacherOrAdmin ? (
                                                    <>
                                                        <a href={res.originalLink || res.embedUrl} target="_blank" rel="noreferrer" onClick={() => handleTrackAttempt(res)} className="px-3.5 py-2.5 bg-slate-600 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-slate-700 transition-all">
                                                            <Eye size={14} /> Xem đề
                                                        </a>
                                                        <button onClick={() => { setResourceToAssign(res); setShowAssignModal(true); }} className="px-3.5 py-2.5 bg-indigo-600 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-indigo-700 transition-all cursor-pointer">
                                                            <Users size={14} /> Giao bài
                                                        </button>
                                                        <button onClick={() => handleCopyLink(res.originalLink || res.embedUrl || '')} className="px-3.5 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-emerald-700 transition-all cursor-pointer" title="Sao chép link đề">
                                                            <ClipboardCopy size={14} /> Sao chép
                                                        </button>
                                                        {res.sheetUrl && (
                                                            <a href={res.sheetUrl} target="_blank" rel="noreferrer" className="px-3.5 py-2.5 bg-amber-500 text-white rounded-xl text-[10px] font-bold shadow-md flex items-center gap-1.5 hover:bg-amber-600 transition-all">
                                                                <FileCheck size={14} /> Kết quả
                                                            </a>
                                                        )}
                                                        {canManage && (
                                                            <>
                                                                <button onClick={() => openEditModal(res)} className="p-2.5 text-blue-600 bg-blue-50 border border-blue-100 rounded-xl hover:bg-blue-600 hover:text-white transition-all cursor-pointer">
                                                                    <Edit3 size={16} />
                                                                </button>
                                                                <button onClick={() => handleDeleteResource(res)} className="p-2.5 text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-600 hover:text-white transition-all cursor-pointer">
                                                                    <Trash2 size={16} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="flex gap-2 w-full justify-end">
                                                        {res.sheetUrl && (
                                                            <a href={res.sheetUrl} target="_blank" rel="noreferrer" className="px-4 py-2.5 bg-amber-500 text-white rounded-xl text-[11px] font-bold shadow-md hover:scale-105 transition-all flex items-center gap-2">
                                                                <FileCheck size={14} /> Kết quả
                                                            </a>
                                                        )}
                                                        <a href={res.originalLink || res.embedUrl} target="_blank" rel="noreferrer" onClick={(e) => handleOpenResource(e, res)} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[11px] font-bold shadow-md hover:scale-105 transition-all flex items-center gap-2">
                                                            <Edit3 size={14} /> Làm bài
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}

                                {filteredList.length === 0 && (
                                    <div className="py-20 text-center text-slate-300">
                                        <Folder size={48} className="mx-auto mb-4 opacity-20" />
                                        <p className="text-sm font-bold uppercase tracking-widest">Chưa có tài liệu nào trong mục này</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Thêm Học liệu mới">
                <form onSubmit={handleSaveResource} className="space-y-5">
                    <div className="space-y-4">
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Tiêu đề học liệu</label>
                            <input type="text" className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50 font-bold" placeholder="VD: Đề cương ôn tập học kỳ 1 Toán 12..." value={newTitle} onChange={e => setNewTitle(e.target.value)} required />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Thuộc đề mục bài (Tùy chọn)</label>
                            {currentChapterTopics.length > 0 ? (
                                <select 
                                    className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50 font-bold text-slate-700 text-sm outline-none"
                                    value={newSubChapter}
                                    onChange={e => setNewSubChapter(e.target.value)}
                                >
                                    <option value="">-- Thuộc chung cả chương --</option>
                                    {currentChapterTopics.map(t => (
                                        <option key={t.id} value={t.name}>{t.name}</option>
                                    ))}
                                </select>
                            ) : (
                                <input 
                                    type="text" 
                                    className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50 font-bold" 
                                    placeholder="VD: Bài 1: Mệnh đề toán học..." 
                                    value={newSubChapter} 
                                    onChange={e => setNewSubChapter(e.target.value)} 
                                />
                            )}
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Link đề (Embed/URL)</label>
                            <input type="url" className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50" placeholder="https://..." value={newOriginalLink} onChange={e => setNewOriginalLink(e.target.value)} required />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Link Kết quả/Sheet (Tùy chọn)</label>
                            <input type="url" className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50" placeholder="Dán link sheet đáp án..." value={newSheetUrl} onChange={e => setNewSheetUrl(e.target.value)} />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Giá bán (Xu)</label>
                            <input type="number" className="w-full border-2 border-slate-100 p-4 rounded-2xl bg-slate-50 font-black text-rose-600" value={newPrice} onChange={e => setNewPrice(Number(e.target.value))} />
                        </div>
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 text-white py-5 rounded-[24px] font-black shadow-xl flex items-center justify-center gap-2 hover:bg-blue-700 transition-all">
                        {isSubmitting ? <Loader2 className="animate-spin" size={20}/> : <Save size={20}/>} Lưu học liệu
                    </button>
                </form>
            </Modal>
            
            <Modal isOpen={showAssignModal} onClose={handleCloseAssign} title={`Giao bài: ${resourceToAssign?.title}`}>
                <div className="space-y-6">
                    {!selectedClassForAssign ? (
                        <div className="space-y-3">
                            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Bước 1: Chọn lớp muốn giao</p>
                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                                {myClasses.map(cls => (
                                    <button key={cls.id} onClick={() => { setSelectedClassForAssign(cls); fetchClassProfiles(cls.students); }} className="w-full p-4 bg-white border-2 border-slate-100 rounded-2xl flex justify-between items-center hover:border-indigo-500 hover:bg-slate-50 transition-all group">
                                        <div className="text-left"><p className="font-bold text-slate-800 text-sm">{cls.name}</p><p className="text-[10px] text-slate-400">{cls.students.length} Học sinh</p></div>
                                        <ChevronRight size={18} className="text-slate-300 group-hover:text-indigo-500" />
                                    </button>
                                ))}
                                {myClasses.length === 0 && <p className="text-center py-10 text-slate-400 font-bold italic">Bạn chưa tạo lớp học nào.</p>}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <button onClick={() => setSelectedClassForAssign(null)} className="text-[11px] font-bold text-slate-400 flex items-center gap-1 hover:text-indigo-600"><ArrowLeft size={14}/> Đổi lớp</button>
                                <p className="text-sm font-black text-slate-800">Lớp {selectedClassForAssign.name}</p>
                            </div>
                            
                            <div className="bg-indigo-50 p-4 rounded-2xl flex items-center justify-between mb-2">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm"><Users size={20}/></div>
                                    <div><p className="text-[11px] font-black text-indigo-800 uppercase leading-none mb-1">Cả lớp</p><p className="text-[10px] text-indigo-400 font-bold">Giao cho tất cả {selectedClassForAssign.students.length} học sinh</p></div>
                                </div>
                                <button onClick={() => { setSelectedStudents([]); handleAssignToTarget(); }} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-[11px] font-bold shadow-md hover:bg-indigo-700">Giao cả lớp</button>
                            </div>

                            <div className="space-y-2">
                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Hoặc chọn học sinh cụ thể:</p>
                                <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-1">
                                    {isLoadingProfiles ? (
                                        <div className="py-10 text-center"><Loader2 className="animate-spin mx-auto text-slate-300" /></div>
                                    ) : (
                                        classStudentProfiles.map(s => (
                                            <div key={s.uid} onClick={() => toggleStudentSelection(s.uid)} className={`p-3 border-2 rounded-2xl flex justify-between items-center cursor-pointer transition-all ${selectedStudents.includes(s.uid) ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-50'}`}>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-[10px] font-black">{s.name?.charAt(0)}</div>
                                                    <span className="text-[12px] font-bold text-slate-700">{s.name}</span>
                                                </div>
                                                {selectedStudents.includes(s.uid) ? <CheckCircle2 size={18} className="text-indigo-600" /> : <div className="w-5 h-5 border-2 border-slate-100 rounded-full" />}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                            
                            {selectedStudents.length > 0 && (
                                <button onClick={handleAssignToTarget} className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black shadow-xl hover:bg-indigo-700 flex items-center justify-center gap-2 animate-fade-in"><UserCheck size={20}/> Giao cho {selectedStudents.length} học sinh đã chọn</button>
                            )}
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
};
