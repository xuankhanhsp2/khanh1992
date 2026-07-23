import React, { useState, useEffect } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS } from '../constants';
import { Game, UserProfile } from '../types';
import { Modal } from '../components/Modal';
import { 
    Plus, Trash2, Edit3, AppWindow, RefreshCcw, 
    Gamepad2, Sparkles, Trophy, Rocket, Zap, Smile, Brain, Play,
    BookOpen, FolderOpen, Laptop, ClipboardList, GraduationCap, Users, FileText, Video, Heart, Lightbulb, X,
    School, Layers, LayoutGrid
} from 'lucide-react';
import { AVAILABLE_COLORS, ICONS_MAP, AVAILABLE_ICONS, getAppVisual } from './GamesPage';

interface Props { user: UserProfile; }

export const SMART_CATEGORIES = [
    { id: 'all', label: 'Tất cả', icon: LayoutGrid },
    { id: 'thpt', label: 'Toán THPT', icon: GraduationCap },
    { id: 'thcs', label: 'Toán THCS', icon: School },
    { id: 'tong_hop', label: 'Tổng hợp', icon: Layers }
];

export const getSmartCategory = (g: Game) => {
    if (g.category) return g.category;
    
    const titleLower = (g.title || '').toLowerCase();
    if (titleLower.includes('thpt') || titleLower.includes('cấp 3') || titleLower.includes('lớp 10') || titleLower.includes('lớp 11') || titleLower.includes('lớp 12') || titleLower.includes('10') || titleLower.includes('11') || titleLower.includes('12')) {
        return 'thpt';
    }
    if (titleLower.includes('thcs') || titleLower.includes('cấp 2') || titleLower.includes('lớp 6') || titleLower.includes('lớp 7') || titleLower.includes('lớp 8') || titleLower.includes('lớp 9') || titleLower.includes('6') || titleLower.includes('7') || titleLower.includes('8') || titleLower.includes('9')) {
        return 'thcs';
    }
    return 'tong_hop';
};

const getTimestamp = (item: any) => {
    if (!item.createdAt) return 0;
    if (typeof item.createdAt.toMillis === 'function') return item.createdAt.toMillis();
    if (item.createdAt.seconds) return item.createdAt.seconds * 1000 + (item.createdAt.nanoseconds / 1000000 || 0);
    if (typeof item.createdAt === 'string') return new Date(item.createdAt).getTime();
    if (item.createdAt instanceof Date) return item.createdAt.getTime();
    if (typeof item.createdAt === 'number') return item.createdAt;
    return 0;
};

export const SmartRepoPage: React.FC<Props> = ({ user }) => {
    const [items, setItems] = useState<Game[]>([]);
    const [isScanning, setIsScanning] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingItem, setEditingItem] = useState<Game | null>(null);
    
    // Category states
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [category, setCategory] = useState('tong_hop');
    
    // Form States
    const [title, setTitle] = useState('');
    const [url, setUrl] = useState('');
    const [price, setPrice] = useState(0);
    const [iconColor, setIconColor] = useState('violet');
    const [iconName, setIconName] = useState('Brain');
    const [iconUrl, setIconUrl] = useState('');
    const [hideTitle, setHideTitle] = useState(false);

    const scanAllItems = () => {
        setIsScanning(true);
        const itemMap: Record<string, Game[]> = {};

        LEGACY_APP_IDS.forEach(aid => {
            db.collection(`artifacts/${aid}/public/data/smart_repo_apps`).get().then(snap => {
                const data = snap.docs.map(d => ({ id: d.id, _appSource: aid, ...d.data() } as any as Game));
                itemMap[aid] = data;
                
                const combined: Game[] = [];
                const seen = new Set<string>();
                Object.values(itemMap).forEach(list => {
                    list.forEach(item => {
                        const key = (item.url || item.id) + (item.title || '');
                        if (!seen.has(key)) {
                            seen.add(key);
                            combined.push(item);
                        }
                    });
                });
                // Sort descending (newest first)
                combined.sort((a, b) => getTimestamp(b) - getTimestamp(a));
                setItems(combined);
            });
        });
        setTimeout(() => setIsScanning(false), 1500);
    };

    useEffect(() => {
        scanAllItems();
    }, []);

    const handleAddItem = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingItem) {
            const targetAppId = (editingItem as any)._appSource || APP_ID;
            await db.doc(`artifacts/${targetAppId}/public/data/smart_repo_apps/${editingItem.id}`).set({
                title, url, price: Number(price), iconColor, iconName, iconUrl, hideTitle, category
            }, { merge: true });
            alert("Đã cập nhật kho smart thành công!");
        } else {
            await db.collection(`artifacts/${APP_ID}/public/data/smart_repo_apps`).add({
                title, url, price: Number(price), uploaderId: user.uid, iconColor, iconName, iconUrl, hideTitle, category, createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert("Đã đăng công cụ smart thành công!");
        }
        setShowModal(false); setTitle(''); setUrl(''); setPrice(0); setIconUrl(''); setHideTitle(false); setEditingItem(null);
        scanAllItems();
    };

    const handleEditClick = (g: Game) => {
        setEditingItem(g);
        setTitle(g.title);
        setUrl(g.url);
        setPrice(g.price || 0);
        setIconColor((g as any).iconColor || 'violet');
        setIconName((g as any).iconName || 'Brain');
        setIconUrl((g as any).iconUrl || '');
        setHideTitle(!!g.hideTitle);
        setCategory(getSmartCategory(g));
        setShowModal(true);
    };

    const handleDeleteClick = async (g: Game) => {
        if (confirm("Xác nhận xóa công cụ này?")) {
            const targetAppId = (g as any)._appSource || APP_ID;
            await db.doc(`artifacts/${targetAppId}/public/data/smart_repo_apps/${g.id}`).delete();
            scanAllItems();
        }
    };

    const isPurchased = (game: Game) => user.role === 'admin' || user.uid === game.uploaderId || !game.price || (user.purchased || []).includes(game.id);

    const handlePurchase = async (game: Game) => {
        if (user.balance < game.price) { alert("Số dư không đủ!"); return; }
        if (confirm(`Sở hữu công cụ này với giá ${game.price} Xu?`)) {
            await db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`).update({
                balance: firebase.firestore.FieldValue.increment(-game.price),
                purchased: [...(user.purchased || []), game.id]
            });
        }
    };

    const handleOpenAddModal = () => {
        setEditingItem(null);
        setTitle('');
        setUrl('');
        setPrice(0);
        setIconColor('violet');
        setIconName('Brain');
        setIconUrl('');
        setHideTitle(false);
        setCategory('tong_hop');
        setShowModal(true);
    };

    return (
        <div className="animate-fade-in h-full bg-white p-4 md:p-6 overflow-y-auto no-scrollbar">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h2 className="text-xl md:text-2xl font-black text-[#0f172a] tracking-tighter">Kho Smart</h2>
                        <span className="text-[12px] font-bold text-violet-600 bg-violet-50 py-1.5 rounded-full px-5 inline-block mt-1">Học liệu và công cụ trí tuệ thông minh</span>
                    </div>
                    
                    <div className="flex gap-2 text-nowrap">
                        <button onClick={scanAllItems} className={`p-3 rounded-xl bg-white border border-slate-100 text-violet-600 shadow-sm hover:bg-violet-50 transition-all ${isScanning ? 'animate-spin' : ''}`}>
                            <RefreshCcw size={20}/>
                        </button>
                        {(user.role === 'teacher' || user.role === 'admin') && (
                            <button onClick={handleOpenAddModal} className="bg-violet-600 text-white px-5 py-3 rounded-xl font-bold shadow-lg hover:scale-105 transition-all flex items-center gap-2 text-[12px] tracking-widest">
                                <Plus size={18}/> Thêm Smart App
                            </button>
                        )}
                    </div>
                </div>

                {/* Danh mục con (Thư mục nhỏ) */}
                <div className="flex items-center gap-2 mb-8 overflow-x-auto no-scrollbar py-2 -mx-4 px-4 md:mx-0 md:px-0">
                    {SMART_CATEGORIES.map(cat => {
                        const Icon = cat.icon;
                        const isActive = selectedCategory === cat.id;
                        return (
                            <button
                                key={cat.id}
                                onClick={() => setSelectedCategory(cat.id)}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold transition-all whitespace-nowrap border cursor-pointer ${
                                    isActive
                                        ? 'bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-600/20'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                <Icon size={14} className={isActive ? 'text-white' : 'text-slate-400'} />
                                {cat.label}
                            </button>
                        );
                    })}
                </div>

                {/* Clean grid with horizontal cards */}
                {items.filter(g => selectedCategory === 'all' || getSmartCategory(g) === selectedCategory).length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-300">
                        <AppWindow size={48} className="opacity-30 mb-3" />
                        <p className="text-[13px] font-black uppercase tracking-wider">Chưa có công cụ nào trong mục này</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pb-32">
                        {items.filter(g => selectedCategory === 'all' || getSmartCategory(g) === selectedCategory).map(g => {
                            const purchased = isPurchased(g);
                            const { colorClasses, IconComponent } = getAppVisual(g.title, g.id, (g as any).iconColor, (g as any).iconName);
                            
                            const ItemContent = (
                                <div className="w-full min-h-[104px] py-4 px-5 bg-white border border-slate-100 rounded-[22px] shadow-sm hover:shadow-md hover:scale-[1.02] hover:border-slate-200 transition-all duration-300 flex items-center gap-4 relative group">
                                    {/* Cost/Lock indicator if not purchased */}
                                    {!purchased && (
                                        <div className="absolute top-2 right-2 bg-amber-500 text-white rounded-full px-2 py-0.5 text-[9px] font-black shadow-sm z-10">
                                            {g.price} xu
                                        </div>
                                    )}

                                    <div className="w-14 h-14 flex items-center justify-center relative shrink-0 group-hover:scale-105 transition-all duration-300">
                                        {g.iconUrl ? (
                                            <img src={g.iconUrl} alt={g.title} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                                        ) : (
                                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses.bg} ${colorClasses.text} shrink-0`}>
                                                <IconComponent size={22} />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0 pr-4 text-left">
                                        {!g.hideTitle && (
                                            <h3 className="font-bold text-slate-800 text-[13.5px] md:text-[14.5px] leading-snug truncate whitespace-nowrap w-full tracking-tight group-hover:text-violet-600 transition-colors font-sans">
                                                {g.title}
                                            </h3>
                                        )}
                                    </div>
                                </div>
                            );

                            return (
                                <div key={g.id} className="relative group flex flex-col items-center transition-all duration-200">
                                    {/* Admin/Uploader actions overlay */}
                                    {(user.uid === g.uploaderId || user.role === 'admin') && (
                                        <div className="absolute top-2 right-2 flex gap-1 bg-white/95 backdrop-blur-sm p-1 rounded-lg border border-slate-100 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity z-20">
                                            <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleEditClick(g); }} className="text-blue-500 hover:text-blue-700 p-1" title="Sửa">
                                                <Edit3 size={11}/>
                                            </button>
                                            <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeleteClick(g); }} className="text-rose-500 hover:text-rose-700 p-1" title="Xóa">
                                                <Trash2 size={11}/>
                                            </button>
                                        </div>
                                    )}

                                    {purchased ? (
                                        <a href={g.url} target="_blank" rel="noreferrer" className="w-full flex flex-col items-center group">
                                            {ItemContent}
                                        </a>
                                    ) : (
                                        <button onClick={() => handlePurchase(g)} className="w-full flex flex-col items-center group">
                                            {ItemContent}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <Modal isOpen={showModal} onClose={() => { setShowModal(false); setEditingItem(null); }} title={editingItem ? "Sửa Smart App" : "Thêm Smart App"}>
                <form onSubmit={handleAddItem} className="space-y-4">
                    <input type="text" className="w-full border border-slate-200 p-3.5 rounded-xl font-bold text-slate-800 bg-slate-50 outline-none focus:border-violet-500" value={title} onChange={e=>setTitle(e.target.value)} required placeholder="Tên Smart App..." />
                    <input type="url" className="w-full border border-slate-200 p-3.5 rounded-xl font-bold text-slate-800 bg-slate-50 outline-none focus:border-violet-500" value={url} onChange={e=>setUrl(e.target.value)} required placeholder="Link liên kết (URL)..." />
                    
                    {/* Chọn Danh mục */}
                    <div>
                        <label className="text-[12px] font-bold text-slate-400 mb-2 block">Danh mục công cụ</label>
                        <select 
                            className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl font-bold text-slate-800 outline-none focus:border-violet-500 transition-all cursor-pointer"
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                        >
                            {SMART_CATEGORIES.filter(c => c.id !== 'all').map(c => (
                                <option key={c.id} value={c.id}>{c.label}</option>
                            ))}
                        </select>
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
                                        className={`p-2 rounded-lg flex items-center justify-center transition-all ${iconName === icName ? 'bg-violet-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
                                    >
                                        <Icon size={18} />
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Chọn Màu */}
                    <div>
                        <label className="text-[12px] font-bold text-slate-400 mb-2 block">Chọn màu sắc</label>
                        <div className="grid grid-cols-5 gap-1.5">
                            {AVAILABLE_COLORS.map(col => (
                                <button
                                    type="button"
                                    key={col.id}
                                    onClick={() => setIconColor(col.id)}
                                    className={`py-2 px-1 rounded-lg text-[10px] font-bold text-center border transition-all ${iconColor === col.id ? col.activeBg : `${col.bg} ${col.text} border-transparent hover:border-slate-300`}`}
                                >
                                    {col.id.toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Admin Icon Upload Option */}
                    {user.role === 'admin' && (
                        <div className="space-y-1">
                            <label className="text-[12px] font-bold text-slate-400 mb-1 block">Tải lên ảnh biểu tượng thay thế (Chỉ dành cho Admin)</label>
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
                                            className="absolute top-0 right-0 bg-rose-500 text-white rounded-full p-0.5"
                                        >
                                            <X size={10} />
                                        </button>
                                    </div>
                                )}
                            </div>
                            <input 
                                type="text" 
                                placeholder="Hoặc điền link ảnh icon..." 
                                className="w-full border border-slate-200 p-2 rounded-xl text-[12px] bg-slate-50 outline-none mt-1.5 focus:border-violet-500" 
                                value={iconUrl} 
                                onChange={e => setIconUrl(e.target.value)} 
                            />
                        </div>
                    )}

                    {/* Tùy chọn ẩn tên chữ dưới ảnh */}
                    <div className="flex items-center gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-100/50 transition-colors">
                        <input 
                            type="checkbox" 
                            id="hideTitleCheckbox" 
                            className="w-4 h-4 text-violet-600 border-slate-300 rounded focus:ring-violet-500 cursor-pointer"
                            checked={hideTitle} 
                            onChange={e => setHideTitle(e.target.checked)} 
                        />
                        <label htmlFor="hideTitleCheckbox" className="text-[12px] font-bold text-slate-600 cursor-pointer select-none">
                            Ẩn tên chữ dưới biểu tượng (Hữu ích khi ảnh biểu tượng đã tích hợp sẵn thông tin)
                        </label>
                    </div>

                    <div>
                        <label className="text-[11px] font-bold text-slate-400 mb-1 block text-center">Giá sở hữu (Xu)</label>
                        <input type="number" className="w-full border border-slate-200 p-2.5 rounded-xl font-black text-red-600 text-xl bg-slate-50 outline-none text-center focus:border-violet-500" value={price} onChange={e=>setPrice(Number(e.target.value))} min="0" />
                    </div>
                    <button type="submit" className="w-full bg-violet-600 hover:bg-violet-700 text-white py-3.5 rounded-xl font-black shadow-lg transition-all text-sm">
                        {editingItem ? "Lưu thay đổi" : "Xác nhận đăng"}
                    </button>
                </form>
            </Modal>
        </div>
    );
};
