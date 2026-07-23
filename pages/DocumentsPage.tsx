
import React, { useState, useEffect, useMemo } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS } from '../constants';
import { SharedDocument, UserProfile } from '../types';
import { Modal } from '../components/Modal';
import { Plus, Trash2, ShoppingCart, FileText, School, Search, RefreshCcw, Home, Globe, Calendar, Coins, ExternalLink, ArrowLeft, Folder, Edit3, X } from 'lucide-react';
import { AVAILABLE_COLORS, ICONS_MAP, AVAILABLE_ICONS, getAppVisual } from './GamesPage';

interface Props {
    user: UserProfile;
    systemYear: string;
}

export const DocumentsPage: React.FC<Props> = ({ user, systemYear }) => {
    const [docs, setDocs] = useState<SharedDocument[]>([]);
    const [isScanning, setIsScanning] = useState(false);
    const [viewScope, setViewScope] = useState<'my_school' | 'other_schools'>('my_school'); 
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedYear, setSelectedYear] = useState('all');
    const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [editingDoc, setEditingDoc] = useState<SharedDocument | null>(null);

    const [title, setTitle] = useState('');
    const [url, setUrl] = useState('');
    const [thumb, setThumb] = useState('');
    const [downloadUrl, setDownloadUrl] = useState('');
    const [price, setPrice] = useState(0);
    const [iconColor, setIconColor] = useState('blue');
    const [iconName, setIconName] = useState('FileText');
    const [iconUrl, setIconUrl] = useState('');

    const userSchool = (user.school || 'THPT Ba Sơn').trim().toLowerCase();
    const isAdmin = user.role === 'admin';

    const scanAllDocs = () => {
        setIsScanning(true);
        const docMap: Record<string, SharedDocument[]> = {};
        let completed = 0;

        LEGACY_APP_IDS.forEach(aid => {
            db.collection(`artifacts/${aid}/public/data/shared_documents`).get().then(snap => {
                const data = snap.docs.map(d => ({ 
                    id: d.id, 
                    _appSource: aid, 
                    ...d.data() 
                } as any as SharedDocument));
                docMap[aid] = data;
            }).catch(err => {
                console.error(`Lỗi tải tài liệu từ ${aid}:`, err);
            }).finally(() => {
                completed++;
                if (completed === LEGACY_APP_IDS.length) {
                    const combined: SharedDocument[] = [];
                    const seen = new Set<string>();
                    
                    const sortedAppIds = [APP_ID, ...LEGACY_APP_IDS.filter(id => id !== APP_ID)];
                    sortedAppIds.forEach(id => {
                        if (docMap[id]) {
                            docMap[id].forEach(item => {
                                if (!seen.has(item.id)) {
                                    seen.add(item.id);
                                    combined.push(item);
                                }
                            });
                        }
                    });

                    combined.sort((a, b) => {
                        const timeA = a.createdAt?.seconds || (a.createdAt ? new Date(a.createdAt).getTime() / 1000 : 0);
                        const timeB = b.createdAt?.seconds || (b.createdAt ? new Date(b.createdAt).getTime() / 1000 : 0);
                        return timeB - timeA;
                    });

                    setDocs(combined);
                    setIsScanning(false);
                }
            });
        });
    };

    useEffect(() => {
        scanAllDocs();
    }, []);

    const handleUpdatePrice = async (docItem: SharedDocument, newPrice: number) => {
        try {
            const source = (docItem as any)._appSource || APP_ID;
            await db.doc(`artifacts/${source}/public/data/shared_documents/${docItem.id}`).update({
                price: newPrice
            });
        } catch (e) {
            console.error("Lỗi cập nhật giá:", e);
        }
    };

    const handleOpenAddModal = () => {
        setEditingDoc(null);
        setTitle('');
        setUrl('');
        setThumb('');
        setDownloadUrl('');
        setPrice(0);
        setIconColor('blue');
        setIconName('FileText');
        setIconUrl('');
        setShowModal(true);
    };

    const handleOpenEditModal = (docItem: SharedDocument) => {
        setEditingDoc(docItem);
        setTitle(docItem.title || '');
        setUrl(docItem.url || '');
        setPrice(docItem.price || 0);
        setIconColor((docItem as any).iconColor || 'blue');
        setIconName((docItem as any).iconName || 'FileText');
        setIconUrl(docItem.iconUrl || docItem.thumb || '');
        setThumb(docItem.thumb || '');
        setShowModal(true);
    };

    const handleSaveDoc = async (e: React.FormEvent) => {
        e.preventDefault();
        const finalThumb = iconUrl || thumb;

        if (editingDoc) {
            const targetAppId = (editingDoc as any)._appSource || APP_ID;
            await db.doc(`artifacts/${targetAppId}/public/data/shared_documents/${editingDoc.id}`).update({
                title,
                url,
                price: Number(price),
                iconColor,
                iconName,
                iconUrl: finalThumb,
                thumb: finalThumb
            });
            alert("Đã cập nhật tài liệu thành công!");
        } else {
            const currentSchool = user.school || 'THPT Ba Sơn';
            const defaultUserName = user.name?.trim() || (isAdmin ? 'Ban chuyên môn' : 'Giáo viên');
            await db.collection(`artifacts/${APP_ID}/public/data/shared_documents`).add({
                title, url,
                thumb: finalThumb,
                downloadUrl,
                price: Number(price),
                uploaderId: user.uid,
                userName: defaultUserName,
                school: currentSchool,
                schoolYear: selectedYear === 'all' ? systemYear : selectedYear, 
                iconColor,
                iconName,
                iconUrl: finalThumb,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert("Đã đăng tài liệu thành công!");
        }

        setShowModal(false);
        setEditingDoc(null);
        setTitle(''); setUrl(''); setThumb(''); setDownloadUrl(''); setPrice(0); setIconUrl(''); setIconColor('blue'); setIconName('FileText');
        scanAllDocs();
    };

    const handleRenameFolder = async (groupUserId: string, currentName: string, docsInGroup: SharedDocument[]) => {
        if (!isAdmin) return;
        const newName = prompt("Nhập tên mới cho thư mục:", currentName);
        if (!newName || !newName.trim() || newName.trim() === currentName) return;

        const trimmed = newName.trim();
        try {
            const promises = docsInGroup.map(d => {
                const source = (d as any)._appSource || APP_ID;
                return db.doc(`artifacts/${source}/public/data/shared_documents/${d.id}`).update({
                    userName: trimmed
                });
            });
            await Promise.all(promises);
            alert(`Đã đổi tên thư mục thành "${trimmed}" thành công!`);
            scanAllDocs();
        } catch (err: any) {
            alert("Lỗi khi đổi tên thư mục: " + (err?.message || err));
        }
    };

    const handleDeleteDoc = async (docItem: SharedDocument) => {
        if (!confirm("Bạn có chắc chắn muốn xóa tài liệu này vĩnh viễn?")) return;
        try {
            const source = (docItem as any)._appSource || APP_ID;
            await db.doc(`artifacts/${source}/public/data/shared_documents/${docItem.id}`).delete();
            alert("Đã xóa tài liệu thành công.");
            scanAllDocs();
        } catch (e) {
            alert("Lỗi khi xóa: " + e);
        }
    };

    const handlePurchase = async (docItem: SharedDocument) => {
        if (user.balance < docItem.price) { alert("Số dư không đủ!"); return; }
        if (confirm(`Mua tài liệu này với giá ${docItem.price} Xu?`)) {
            const userRef = db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`);
            await userRef.update({
                balance: firebase.firestore.FieldValue.increment(-docItem.price),
                purchased: [...(user.purchased || []), docItem.id]
            });
        }
    };

    const handleOpenDocument = (docItem: SharedDocument) => {
        if (!docItem.url) {
            alert("Tài liệu này không có liên kết nguồn!");
            return;
        }
        window.open(docItem.url, '_blank');
    };

    const isPurchased = (docItem: SharedDocument) => isAdmin || user.uid === docItem.uploaderId || !docItem.price || (user.purchased || []).includes(docItem.id);

    const filteredDocs = docs.filter(d => {
        if (searchTerm.trim() !== '') return d.title?.toLowerCase().includes(searchTerm.toLowerCase());
        if (d.schoolYear && d.schoolYear !== selectedYear && selectedYear !== 'all') return false;
        return true;
    });

    const docsByTeacher = useMemo(() => {
        const groups: Record<string, { name: string, docs: SharedDocument[], userId: string }> = {};
        filteredDocs.forEach(d => {
            const id = d.uploaderId || 'system';
            const defaultName = d.userName?.trim() || (id === 'admin' || id === 'system' ? "Ban chuyên môn" : "Giáo viên");
            if (!groups[id]) {
                groups[id] = { name: defaultName, docs: [], userId: id };
            }
            groups[id].docs.push(d);
        });
        return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name));
    }, [filteredDocs]);

    const displayDocs = useMemo(() => {
        if (!selectedTeacherId) return [];
        return filteredDocs.filter(d => (d.uploaderId || 'system') === selectedTeacherId);
    }, [filteredDocs, selectedTeacherId]);

    const formatDate = (timestamp: any) => {
        if (!timestamp) return '';
        const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
        return date.toLocaleDateString('vi-VN');
    };

    return (
        <div className="animate-fade-in pb-20 bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 h-full overflow-y-auto no-scrollbar font-sans">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6">
                <div>
                    <div className="flex items-center gap-3">
                        {selectedTeacherId && (
                            <button onClick={() => setSelectedTeacherId(null)} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 border border-slate-200">
                                <ArrowLeft size={18}/>
                            </button>
                        )}
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                            {selectedTeacherId 
                                ? `Tài liệu của: ${docsByTeacher.find(t => t.userId === selectedTeacherId)?.name || 'Giáo viên'}`
                                : 'Tài liệu chia sẻ'
                            }
                            {selectedTeacherId && isAdmin && (() => {
                                const currentGroup = docsByTeacher.find(t => t.userId === selectedTeacherId);
                                if (!currentGroup) return null;
                                return (
                                    <button
                                        onClick={() => handleRenameFolder(currentGroup.userId, currentGroup.name, currentGroup.docs)}
                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all cursor-pointer"
                                        title="Đổi tên thư mục này"
                                    >
                                        <Edit3 size={18} />
                                    </button>
                                );
                            })()}
                        </h2>
                    </div>
                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 py-1 rounded-full px-4 inline-block mt-1">Kho tài liệu giáo dục {user.school || 'THPT Ba Sơn'} & Cộng đồng</span>
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                    {/* School filter removed for layout simplification */}
                    <button onClick={scanAllDocs} className={`p-3 rounded-xl bg-white border border-slate-100 text-blue-600 shadow-sm hover:bg-blue-50 transition-all ${isScanning ? 'animate-spin' : ''}`}>
                        <RefreshCcw size={18}/>
                    </button>

                    {(user.role === 'teacher' || isAdmin) && (
                        <button onClick={handleOpenAddModal} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold shadow-xl hover:bg-blue-700 transition-all flex items-center gap-2 text-xs cursor-pointer">
                            <Plus size={18} /> Đăng tài liệu
                        </button>
                    )}
                </div>
            </div>

            <div className="mb-8 flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <input type="text" placeholder={`Tìm kiếm tài liệu...`} className="w-full border-2 border-slate-100 p-4 pl-12 rounded-2xl focus:border-blue-500 outline-none shadow-sm font-bold text-sm bg-slate-50/50" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                    <Search className="absolute top-4.5 left-4 text-slate-300" size={20} />
                </div>
                <div className="bg-slate-50 border-2 border-slate-100 p-2.5 rounded-2xl flex items-center px-4 shrink-0 min-w-[200px] shadow-sm">
                    <Calendar size={16} className="text-blue-500 mr-2 shrink-0"/>
                    <select className="bg-transparent w-full font-bold text-sm outline-none text-slate-700 cursor-pointer" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
                        <option value="all">Tất cả năm học</option>
                        <option value="2025 - 2026">Năm học 2025 - 2026</option>
                        <option value="2024 - 2025">Năm học 2024 - 2025</option>
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {!selectedTeacherId && !searchTerm ? (
                    docsByTeacher.map(group => {
                        const { colorClasses, IconComponent } = getAppVisual(group.name, group.userId, 'blue', 'Folder');
                        return (
                            <div 
                                key={group.userId} 
                                onClick={() => setSelectedTeacherId(group.userId)}
                                className="bg-white rounded-[32px] shadow-sm border border-slate-100 p-6 hover:shadow-xl transition-all group flex flex-col items-center text-center border-b-4 border-b-transparent hover:border-b-blue-600 relative cursor-pointer"
                            >
                                {isAdmin && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleRenameFolder(group.userId, group.name, group.docs);
                                        }}
                                        className="absolute top-4 right-4 p-2 bg-slate-50 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-xl transition-colors z-10 cursor-pointer"
                                        title="Đổi tên thư mục này"
                                    >
                                        <Edit3 size={16} />
                                    </button>
                                )}
                                <div className={`w-24 h-16 ${colorClasses.bg} ${colorClasses.text} rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all shadow-inner`}>
                                    <IconComponent size={36} />
                                </div>
                                <h3 className="font-black text-slate-800 text-sm mb-1">{group.name}</h3>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{group.docs.length} tài liệu</p>
                            </div>
                        );
                    })
                ) : (
                    (searchTerm ? filteredDocs : displayDocs).map(d => {
                        const purchased = isPurchased(d);
                        const canDelete = isAdmin || user.uid === d.uploaderId;
                        const displaySchool = (!d.school || d.school === 'Hệ thống') ? 'THPT Ba Sơn' : d.school;
                        const { colorClasses, IconComponent } = getAppVisual(d.title, d.id, d.iconColor, d.iconName);
                        const displayThumb = d.iconUrl || d.thumb;

                        return (
                            <div key={d.id} className="bg-white rounded-[24px] shadow-sm border border-slate-100 overflow-hidden hover:shadow-xl transition-all group flex flex-col p-4 border-b-4 border-b-transparent hover:border-b-blue-600">
                                <div className="aspect-[16/9] bg-slate-50/80 rounded-2xl relative overflow-hidden flex items-center justify-center p-3 mb-4 border border-slate-100 group-hover:bg-slate-100/80 transition-colors">
                                    {displayThumb ? (
                                        <img src={displayThumb} alt={d.title} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                                    ) : (
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses.bg} ${colorClasses.text} shadow-sm group-hover:scale-110 transition-transform duration-300`}>
                                            <IconComponent size={26} />
                                        </div>
                                    )}
                                    {canDelete && (
                                        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all z-10">
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); handleOpenEditModal(d); }} 
                                                className="bg-white/90 shadow-md p-1.5 rounded-full text-blue-600 hover:bg-blue-50 hover:scale-110 active:scale-95 transition-all cursor-pointer"
                                                title="Sửa tài liệu"
                                            >
                                                <Edit3 size={14} />
                                            </button>
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); handleDeleteDoc(d); }} 
                                                className="bg-white/90 shadow-md p-1.5 rounded-full text-red-500 hover:bg-red-50 hover:scale-110 active:scale-95 transition-all cursor-pointer"
                                                title="Xóa tài liệu này"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 flex flex-col">
                                    <h3 className="font-bold text-slate-800 text-sm line-clamp-2 mb-2 h-10 leading-tight">{d.title}</h3>
                                    
                                    <div className="flex items-center gap-2 mb-1">
                                        <School size={12} className="text-blue-400" /><span className="text-[10px] font-bold text-slate-400 truncate">{displaySchool}</span>
                                    </div>
                                    <div className="flex items-center gap-2 mb-3">
                                        <Calendar size={12} className="text-slate-400" /><span className="text-[10px] font-bold text-slate-400">{formatDate(d.createdAt)}</span>
                                    </div>
                                    
                                    {isAdmin && (
                                        <div className="flex items-center bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 gap-2 mb-3">
                                            <Coins size={14} className="text-amber-500" />
                                            <input 
                                                type="number" 
                                                className="w-full bg-transparent border-none outline-none font-bold text-xs text-slate-700" 
                                                defaultValue={d.price}
                                                onBlur={(e) => handleUpdatePrice(d, Number(e.target.value))}
                                            />
                                        </div>
                                    )}
    
                                    <div className="mt-auto flex gap-2">
                                        {purchased ? (
                                            <button 
                                                onClick={() => handleOpenDocument(d)} 
                                                className="flex-1 bg-slate-900 text-white py-3 rounded-xl text-[10px] font-bold hover:bg-slate-800 flex items-center justify-center gap-2 transition cursor-pointer"
                                            >
                                                <ExternalLink size={14}/> Mở xem
                                            </button>
                                        ) : (
                                            <button onClick={() => handlePurchase(d)} className="w-full bg-blue-600 text-white py-3 rounded-xl text-[10px] font-bold hover:bg-blue-700 shadow-md flex items-center justify-center gap-2 transition cursor-pointer"><ShoppingCart size={14}/> {d.price} Xu</button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
            
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingDoc ? "Sửa tài liệu" : "Đăng tài liệu"}>
                 <form onSubmit={handleSaveDoc} className="space-y-4">
                     <div>
                         <label className="text-xs font-bold text-slate-500 mb-1 block">Tên tài liệu</label>
                         <input type="text" className="w-full border p-3 rounded-xl font-bold bg-slate-50 outline-none focus:border-blue-500" placeholder="Nhập tiêu đề tài liệu..." value={title} onChange={e => setTitle(e.target.value)} required />
                     </div>
                     <div>
                         <label className="text-xs font-bold text-slate-500 mb-1 block">Link tài liệu gốc (Drive/PDF/Doc)</label>
                         <input type="url" className="w-full border p-3 rounded-xl font-bold bg-slate-50 outline-none focus:border-blue-500" placeholder="Dán liên kết tại đây..." value={url} onChange={e => setUrl(e.target.value)} required />
                     </div>

                     {/* Chọn Icon */}
                     <div>
                         <label className="text-[12px] font-bold text-slate-400 mb-2 block">Chọn biểu tượng</label>
                         <div className="grid grid-cols-6 gap-2 max-h-[120px] overflow-y-auto p-1.5 border border-slate-100 rounded-xl no-scrollbar bg-slate-50">
                             {AVAILABLE_ICONS.map(icName => {
                                 const Icon = ICONS_MAP[icName];
                                 return (
                                     <button
                                         type="button"
                                         key={icName}
                                         onClick={() => setIconName(icName)}
                                         className={`p-2 rounded-lg flex items-center justify-center transition-all cursor-pointer ${iconName === icName ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
                                     >
                                         <Icon size={18} />
                                     </button>
                                 );
                             })}
                         </div>
                     </div>

                     {/* Chọn Màu */}
                     <div>
                         <label className="text-[12px] font-bold text-slate-400 mb-2 block">Chọn màu sắc biểu tượng</label>
                         <div className="grid grid-cols-5 gap-1.5">
                             {AVAILABLE_COLORS.map(col => (
                                 <button
                                     type="button"
                                     key={col.id}
                                     onClick={() => setIconColor(col.id)}
                                     className={`py-2 px-1 rounded-lg text-[10px] font-bold text-center border transition-all cursor-pointer ${iconColor === col.id ? col.activeBg : `${col.bg} ${col.text} border-transparent hover:border-slate-300`}`}
                                 >
                                     {col.id.toUpperCase()}
                                 </button>
                             ))}
                         </div>
                     </div>

                     {/* Ảnh bìa / Biểu tượng tùy chọn */}
                     <div className="space-y-1">
                         <label className="text-[12px] font-bold text-slate-400 mb-1 block">Tải lên ảnh bìa/biểu tượng (Tùy chọn)</label>
                         <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                             <input 
                                 type="file" 
                                 accept="image/*"
                                 className="text-[12px] font-bold text-slate-600 cursor-pointer flex-1"
                                 onChange={(e) => {
                                     const file = e.target.files?.[0];
                                     if (file) {
                                         const reader = new FileReader();
                                         reader.onloadend = () => {
                                             setIconUrl(reader.result as string);
                                         };
                                         reader.readAsDataURL(file);
                                     }
                                 }}
                             />
                             {iconUrl && (
                                 <div className="relative w-10 h-10 border border-slate-200 rounded-lg overflow-hidden shrink-0 bg-white flex items-center justify-center">
                                     <img src={iconUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                     <button 
                                         type="button" 
                                         onClick={() => setIconUrl('')}
                                         className="absolute top-0 right-0 bg-rose-500 text-white rounded-full p-0.5 cursor-pointer"
                                     >
                                         <X size={10} />
                                     </button>
                                 </div>
                             )}
                         </div>
                     </div>

                     <div>
                         <label className="text-xs font-bold text-slate-500 mb-1 block">Giá sở hữu (Xu)</label>
                         <input type="number" className="w-full border p-3 rounded-xl font-black text-amber-600 bg-slate-50 outline-none focus:border-blue-500" value={price} onChange={e => setPrice(Number(e.target.value))} min="0" />
                     </div>
                     <button type="submit" className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold shadow-lg mt-4 hover:bg-blue-700 transition-all cursor-pointer">Xác nhận đăng</button>
                 </form>
            </Modal>
        </div>
    );
};
