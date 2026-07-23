
import React, { useState, useEffect } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS } from '../constants';
import { Game, UserProfile } from '../types';
import { Modal } from '../components/Modal';
import { 
    Plus, Trash2, Edit3, AppWindow, RefreshCcw, 
    Gamepad2, Sparkles, Trophy, Rocket, Zap, Smile, Brain, Play,
    BookOpen, FolderOpen, Laptop, ClipboardList, GraduationCap, Users, FileText, Video, Heart, Lightbulb,
    LayoutGrid, Cpu, PenTool, X
} from 'lucide-react';

interface Props { user: UserProfile; }

export const CATEGORIES = [
    { id: 'all', label: 'Tất cả', icon: LayoutGrid },
    { id: 'game_revision', label: 'Game ôn tập', icon: Gamepad2 },
    { id: 'teaching_tool', label: 'Công cụ dạy học', icon: PenTool },
    { id: 'classroom_utility', label: 'Tiện ích lớp học', icon: Cpu },
    { id: 'lecture_slide', label: 'Bài giảng / Slide', icon: BookOpen },
    { id: 'lesson_planning', label: 'Soạn giáo án', icon: FileText },
    { id: 'pc_utility', label: 'Tiện ích máy tính', icon: Laptop }
];

export const getGameCategory = (g: Game) => {
    if (g.category) return g.category;
    
    const titleLower = (g.title || '').toLowerCase();
    if (titleLower.includes('game') || titleLower.includes('trò chơi') || titleLower.includes('ôn tập') || titleLower.includes('tập kích') || titleLower.includes('đua xe') || titleLower.includes('bắn') || titleLower.includes('vui')) {
        return 'game_revision';
    }
    if (titleLower.includes('dạy học') || titleLower.includes('bảng') || titleLower.includes('vẽ') || titleLower.includes('thước') || titleLower.includes('mô hình') || titleLower.includes('chỉ số') || titleLower.includes('công cụ')) {
        return 'teaching_tool';
    }
    if (titleLower.includes('lớp') || titleLower.includes('quản lý') || titleLower.includes('điểm') || titleLower.includes('tiện ích lớp') || titleLower.includes('sơ đồ') || titleLower.includes('vòng quay')) {
        return 'classroom_utility';
    }
    if (titleLower.includes('bài giảng') || titleLower.includes('slide') || titleLower.includes('trình chiếu') || titleLower.includes('ppt') || titleLower.includes('powerpoint')) {
        return 'lecture_slide';
    }
    if (titleLower.includes('giáo án') || titleLower.includes('soạn') || titleLower.includes('kế hoạch') || titleLower.includes('bài dạy')) {
        return 'lesson_planning';
    }
    if (titleLower.includes('máy tính') || titleLower.includes('calculator') || titleLower.includes('casio') || titleLower.includes('tool') || titleLower.includes('phần mềm') || titleLower.includes('tiện ích máy')) {
        return 'pc_utility';
    }
    return 'game_revision'; // default fallback
};

export const AVAILABLE_COLORS = [
    { id: 'blue', bg: 'bg-blue-100', text: 'text-blue-600', activeBg: 'bg-blue-100 ring-4 ring-blue-500/30 border-blue-400' },
    { id: 'rose', bg: 'bg-rose-100', text: 'text-rose-600', activeBg: 'bg-rose-100 ring-4 ring-rose-500/30 border-rose-400' },
    { id: 'emerald', bg: 'bg-emerald-100', text: 'text-emerald-600', activeBg: 'bg-emerald-100 ring-4 ring-emerald-500/30 border-emerald-400' },
    { id: 'violet', bg: 'bg-violet-100', text: 'text-violet-600', activeBg: 'bg-violet-100 ring-4 ring-violet-500/30 border-violet-400' },
    { id: 'amber', bg: 'bg-amber-100', text: 'text-amber-700', activeBg: 'bg-amber-100 ring-4 ring-amber-500/30 border-amber-400' },
    { id: 'cyan', bg: 'bg-cyan-100', text: 'text-cyan-600', activeBg: 'bg-cyan-100 ring-4 ring-cyan-500/30 border-cyan-400' },
    { id: 'orange', bg: 'bg-orange-100', text: 'text-orange-600', activeBg: 'bg-orange-100 ring-4 ring-orange-500/30 border-orange-400' },
    { id: 'indigo', bg: 'bg-indigo-100', text: 'text-indigo-600', activeBg: 'bg-indigo-100 ring-4 ring-indigo-500/30 border-indigo-400' },
    { id: 'purple', bg: 'bg-purple-100', text: 'text-purple-600', activeBg: 'bg-purple-100 ring-4 ring-purple-500/30 border-purple-400' },
    { id: 'slate', bg: 'bg-slate-100', text: 'text-slate-600', activeBg: 'bg-slate-100 ring-4 ring-slate-500/30 border-slate-400' }
];

export const ICONS_MAP: Record<string, any> = {
    Gamepad2, Sparkles, Trophy, Rocket, Zap, Smile, Brain, Play,
    BookOpen, FolderOpen, Laptop, ClipboardList, GraduationCap, Users, FileText, Video, Heart, Lightbulb
};

export const AVAILABLE_ICONS = Object.keys(ICONS_MAP);

export const getAppVisual = (title: string, id: string, customColor?: string, customIcon?: string) => {
    let IconComponent = Gamepad2;
    if (customIcon && ICONS_MAP[customIcon]) {
        IconComponent = ICONS_MAP[customIcon];
    } else {
        const iconsList = [Gamepad2, Sparkles, Trophy, Rocket, Zap, Smile, Brain, Play];
        const combined = (title + id).toLowerCase();
        let hash = 0;
        for (let i = 0; i < combined.length; i++) {
            hash = combined.charCodeAt(i) + ((hash << 5) - hash);
        }
        const idx = Math.abs(hash);
        IconComponent = iconsList[idx % iconsList.length];
    }

    let colorClasses = { bg: 'bg-slate-100', text: 'text-slate-600' };
    const selectedColor = AVAILABLE_COLORS.find(c => c.id === customColor);
    if (selectedColor) {
        colorClasses = { bg: selectedColor.bg, text: selectedColor.text };
    } else {
        const colorsList = [
            { bg: 'bg-blue-100', text: 'text-blue-600' },
            { bg: 'bg-pink-100', text: 'text-pink-600' },
            { bg: 'bg-teal-100', text: 'text-teal-600' },
            { bg: 'bg-orange-100', text: 'text-orange-600' },
            { bg: 'bg-purple-100', text: 'text-purple-600' },
            { bg: 'bg-sky-100', text: 'text-sky-600' },
            { bg: 'bg-emerald-100', text: 'text-emerald-600' }
        ];
        const combined = (title + id).toLowerCase();
        let hash = 0;
        for (let i = 0; i < combined.length; i++) {
            hash = combined.charCodeAt(i) + ((hash << 5) - hash);
        }
        const idx = Math.abs(hash);
        colorClasses = colorsList[idx % colorsList.length];
    }

    return { colorClasses, IconComponent };
};

export const GamesPage: React.FC<Props> = ({ user }) => {
    const [games, setGames] = useState<Game[]>([]);
    const [isScanning, setIsScanning] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingGame, setEditingGame] = useState<Game | null>(null);
    
    // Category states
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [category, setCategory] = useState('game_revision');
    
    // Form States
    const [title, setTitle] = useState('');
    const [url, setUrl] = useState('');
    const [price, setPrice] = useState(0);
    const [iconColor, setIconColor] = useState('blue');
    const [iconName, setIconName] = useState('Gamepad2');
    const [iconUrl, setIconUrl] = useState('');
    const [hideTitle, setHideTitle] = useState(false);

    const scanAllGames = () => {
        setIsScanning(true);
        const gameMap: Record<string, Game[]> = {};

        LEGACY_APP_IDS.forEach(aid => {
            db.collection(`artifacts/${aid}/public/data/math_games`).get().then(snap => {
                const data = snap.docs.map(d => ({ id: d.id, _appSource: aid, ...d.data() } as any as Game));
                gameMap[aid] = data;
                
                const combined: Game[] = [];
                const seen = new Set<string>();
                Object.values(gameMap).forEach(list => {
                    list.forEach(item => {
                        const key = (item.url || item.id) + (item.title || '');
                        if (!seen.has(key)) {
                            seen.add(key);
                            combined.push(item);
                        }
                    });
                });
                setGames(combined);
            });
        });
        setTimeout(() => setIsScanning(false), 1500);
    };

    useEffect(() => {
        scanAllGames();
    }, []);

    const handleAddGame = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingGame) {
            const targetAppId = (editingGame as any)._appSource || APP_ID;
            await db.doc(`artifacts/${targetAppId}/public/data/math_games/${editingGame.id}`).set({
                title, url, price: Number(price), iconColor, iconName, category, iconUrl, hideTitle
            }, { merge: true });
            alert("Đã cập nhật ứng dụng thành công!");
        } else {
            await db.collection(`artifacts/${APP_ID}/public/data/math_games`).add({
                title, url, price: Number(price), uploaderId: user.uid, iconColor, iconName, category, iconUrl, hideTitle, createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert("Đã đăng ứng dụng thành công!");
        }
        setShowModal(false); setTitle(''); setUrl(''); setPrice(0); setIconUrl(''); setHideTitle(false); setEditingGame(null);
        scanAllGames();
    };

    const handleEditClick = (g: Game) => {
        setEditingGame(g);
        setTitle(g.title);
        setUrl(g.url);
        setPrice(g.price || 0);
        setIconColor((g as any).iconColor || 'blue');
        setIconName((g as any).iconName || 'Gamepad2');
        setCategory(getGameCategory(g));
        setIconUrl(g.iconUrl || '');
        setHideTitle(!!g.hideTitle);
        setShowModal(true);
    };

    const handleDeleteClick = async (g: Game) => {
        if (confirm("Xác nhận xóa ứng dụng này?")) {
            const targetAppId = (g as any)._appSource || APP_ID;
            await db.doc(`artifacts/${targetAppId}/public/data/math_games/${g.id}`).delete();
            scanAllGames();
        }
    };

    const isPurchased = (game: Game) => user.role === 'admin' || user.uid === game.uploaderId || !game.price || (user.purchased || []).includes(game.id);

    const handlePurchase = async (game: Game) => {
        if (user.balance < game.price) { alert("Số dư không đủ!"); return; }
        if (confirm(`Mua ứng dụng này với giá ${game.price} Xu?`)) {
            await db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`).update({
                balance: firebase.firestore.FieldValue.increment(-game.price),
                purchased: [...(user.purchased || []), game.id]
            });
        }
    };

    const handleOpenAddModal = () => {
        setEditingGame(null);
        setTitle('');
        setUrl('');
        setPrice(0);
        setIconColor('blue');
        setIconName('Gamepad2');
        setCategory('game_revision');
        setIconUrl('');
        setHideTitle(false);
        setShowModal(true);
    };

    return (
        <div className="animate-fade-in h-full bg-white p-4 md:p-6 overflow-y-auto no-scrollbar">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-10">
                    <div>
                        <h2 className="text-xl md:text-2xl font-black text-[#0f172a] tracking-tighter">Game & app</h2>
                        <span className="text-[12px] font-bold text-blue-600 bg-blue-50 py-1.5 rounded-full px-5 inline-block mt-1">Hỗ trợ giảng dạy thông minh</span>
                    </div>
                    
                    <div className="flex gap-2">
                        <button onClick={scanAllGames} className={`p-3 rounded-xl bg-white border border-slate-100 text-blue-600 shadow-sm hover:bg-blue-50 transition-all ${isScanning ? 'animate-spin' : ''}`}>
                            <RefreshCcw size={20}/>
                        </button>
                        {(user.role === 'teacher' || user.role === 'admin') && (
                            <button onClick={handleOpenAddModal} className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:scale-105 transition-all flex items-center gap-2 text-[12px] tracking-widest"><Plus size={18}/> Thêm ứng dụng</button>
                        )}
                    </div>
                </div>

                {/* Danh mục con (Thư mục nhỏ) như trong ảnh */}
                <div className="flex items-center gap-2 mb-8 overflow-x-auto no-scrollbar py-2 -mx-4 px-4 md:mx-0 md:px-0">
                    {CATEGORIES.map(cat => {
                        const Icon = cat.icon;
                        const isActive = selectedCategory === cat.id;
                        return (
                            <button
                                key={cat.id}
                                onClick={() => setSelectedCategory(cat.id)}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold transition-all whitespace-nowrap border cursor-pointer ${
                                    isActive
                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                <Icon size={14} className={isActive ? 'text-white' : 'text-slate-400'} />
                                {cat.label}
                            </button>
                        );
                    })}
                </div>

                {/* Smaller, clean grid with frameless design & uniform theme icons */}
                {games.filter(g => selectedCategory === 'all' || getGameCategory(g) === selectedCategory).length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-300">
                        <AppWindow size={48} className="opacity-30 mb-3" />
                        <p className="text-[13px] font-black uppercase tracking-wider">Chưa có ứng dụng nào trong mục này</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6 pb-32">
                        {games.filter(g => selectedCategory === 'all' || getGameCategory(g) === selectedCategory).map(g => {
                            const purchased = isPurchased(g);
                            const { colorClasses, IconComponent } = getAppVisual(g.title, g.id, (g as any).iconColor, (g as any).iconName);
                            
                            const ItemContent = (
                                <div className="w-full h-48 bg-white border border-slate-100 rounded-[20px] p-5 shadow-sm hover:shadow-md hover:scale-[1.03] hover:border-slate-200 transition-all duration-300 flex flex-col items-center justify-center text-center relative group">
                                    {/* Cost/Lock indicator if not purchased */}
                                    {!purchased && (
                                        <div className="absolute top-2.5 left-2.5 bg-amber-500 text-white rounded-full px-2 py-0.5 text-[9px] font-bold shadow-sm z-10">
                                            {g.price} xu
                                        </div>
                                    )}

                                    <div className="w-16 h-16 flex items-center justify-center relative shrink-0 mb-3 group-hover:scale-105 transition-all duration-300">
                                        {g.iconUrl ? (
                                            <img src={g.iconUrl} alt={g.title} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                                        ) : (
                                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses.bg} ${colorClasses.text}`}>
                                                <IconComponent size={24} />
                                            </div>
                                        )}
                                    </div>
                                    {!g.hideTitle && (
                                        <h3 className="font-bold text-slate-800 text-[13px] md:text-[14px] text-center leading-snug line-clamp-2 w-full px-1 tracking-tight group-hover:text-blue-600 transition-colors font-sans">
                                            {g.title}
                                        </h3>
                                    )}
                                </div>
                            );

                            return (
                                <div key={g.id} className="relative group flex flex-col items-center transition-all duration-200">
                                    {/* Admin/Uploader actions overlay */}
                                    {(user.uid === g.uploaderId || user.role === 'admin') && (
                                        <div className="absolute top-2.5 right-2.5 flex gap-1 bg-white/95 backdrop-blur-sm p-1 rounded-lg border border-slate-100 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity z-20">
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

            <Modal isOpen={showModal} onClose={() => { setShowModal(false); setEditingGame(null); }} title={editingGame ? "Sửa ứng dụng" : "Đăng ứng dụng"}>
                <form onSubmit={handleAddGame} className="space-y-4">
                    <input type="text" className="w-full border border-slate-200 p-3.5 rounded-xl font-bold text-slate-800 bg-slate-50 outline-none focus:border-blue-500" value={title} onChange={e=>setTitle(e.target.value)} required placeholder="Tên ứng dụng..." />
                    <input type="url" className="w-full border border-slate-200 p-3.5 rounded-xl font-bold text-slate-800 bg-slate-50 outline-none focus:border-blue-500" value={url} onChange={e=>setUrl(e.target.value)} required placeholder="Link liên kết (URL)..." />
                    
                    {/* Chọn Danh mục */}
                    <div>
                        <label className="text-[12px] font-bold text-slate-400 mb-2 block">Danh mục ứng dụng</label>
                        <select 
                            className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl font-bold text-slate-800 outline-none focus:border-blue-500 transition-all cursor-pointer"
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                        >
                            {CATEGORIES.filter(c => c.id !== 'all').map(c => (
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
                                        className={`p-2 rounded-lg flex items-center justify-center transition-all ${iconName === icName ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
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
                                className="w-full border border-slate-200 p-2 rounded-xl text-[12px] bg-slate-50 outline-none mt-1.5 focus:border-blue-500" 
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
                            className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500 cursor-pointer"
                            checked={hideTitle} 
                            onChange={e => setHideTitle(e.target.checked)} 
                        />
                        <label htmlFor="hideTitleCheckbox" className="text-[12px] font-bold text-slate-600 cursor-pointer select-none">
                            Ẩn tên chữ dưới biểu tượng (Hữu ích khi ảnh biểu tượng đã tích hợp sẵn thông tin)
                        </label>
                    </div>

                    <div>
                        <label className="text-[11px] font-bold text-slate-400 mb-1 block text-center">Giá sở hữu (Xu)</label>
                        <input type="number" className="w-full border border-slate-200 p-2.5 rounded-xl font-black text-red-600 text-xl bg-slate-50 outline-none text-center focus:border-blue-500" value={price} onChange={e=>setPrice(Number(e.target.value))} min="0" />
                    </div>
                    <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-xl font-black shadow-lg transition-all text-sm">
                        {editingGame ? "Lưu thay đổi" : "Xác nhận đăng"}
                    </button>
                </form>
            </Modal>
        </div>
    );
};
