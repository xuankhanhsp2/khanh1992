
import React, { useState } from 'react';
import { db, auth, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS, ACCOUNT_COLLECTIONS } from '../constants';
import { UserProfile } from '../types';
import { Eye, EyeOff } from 'lucide-react';

interface Props {
    onLogin: (user: UserProfile) => void;
}

export const AuthPage: React.FC<Props> = ({ onLogin }) => {
    const [isRegister, setIsRegister] = useState(false);
    const [loading, setLoading] = useState(false);
    
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [role, setRole] = useState('student');
    const [school, setSchool] = useState('THPT Ba Sơn'); 
    const [phone, setPhone] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // States for Forgot Password
    const [showForgotModal, setShowForgotModal] = useState(false);
    const [forgotInput, setForgotInput] = useState('');
    const [forgotResult, setForgotResult] = useState<{ u: string; p: string } | null>(null);
    const [forgotLoading, setForgotLoading] = useState(false);

    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        const inputVal = forgotInput.trim();
        if (!inputVal) {
            alert("Vui lòng nhập tên đăng nhập hoặc số điện thoại.");
            return;
        }
        setForgotLoading(true);
        setForgotResult(null);
        
        const inputLower = inputVal.toLowerCase();
        
        try {
            // Check hardcoded admin email or reserved username first
            if (inputLower === 'khanh92.toan@gmail.com' || inputLower === 'admin') {
                alert("Tài khoản quản trị viên (Admin) không hiển thị mật khẩu vì lý do bảo mật.");
                setForgotLoading(false);
                return;
            }

            // 1. Check if input matches username
            for (const aid of LEGACY_APP_IDS) {
                for (const col of ACCOUNT_COLLECTIONS) {
                    try {
                        const ref = db.doc(`artifacts/${aid}/public/data/${col}/${inputLower}`);
                        const snap = await ref.get();
                        if (snap.exists) {
                            const data = snap.data();
                            if (data && data.password) {
                                if (data.role === 'admin' || data.isAdmin) {
                                    alert("Tài khoản quản trị viên (Admin) không hiển thị mật khẩu vì lý do bảo mật.");
                                    setForgotLoading(false);
                                    return;
                                }
                                setForgotResult({ u: inputLower, p: data.password });
                                setForgotLoading(false);
                                return;
                            }
                        }
                    } catch (e) {}
                }
            }
            
            // 2. Check if input matches phone number
            for (const aid of LEGACY_APP_IDS) {
                for (const col of ACCOUNT_COLLECTIONS) {
                    try {
                        const querySnap = await db.collection(`artifacts/${aid}/public/data/${col}`)
                            .where('phone', '==', inputVal)
                            .limit(1)
                            .get();
                        if (!querySnap.empty) {
                            const doc = querySnap.docs[0];
                            const data = doc.data();
                            if (data && data.password) {
                                if (data.role === 'admin' || data.isAdmin || doc.id.toLowerCase() === 'admin' || doc.id.toLowerCase() === 'khanh92.toan@gmail.com') {
                                    alert("Tài khoản quản trị viên (Admin) không hiển thị mật khẩu vì lý do bảo mật.");
                                    setForgotLoading(false);
                                    return;
                                }
                                setForgotResult({ u: doc.id, p: data.password });
                                setForgotLoading(false);
                                return;
                            }
                        }
                    } catch (e) {}
                }
            }
            
            alert("Không tìm thấy tài khoản tương ứng với thông tin đã nhập.");
        } catch (error: any) {
            alert("Lỗi khi tìm kiếm tài khoản: " + error.message);
        } finally {
            setForgotLoading(false);
        }
    };

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        const u = username.trim().toLowerCase();
        const p = password;
        
        try {
            if (isRegister) {
                const ref = db.doc(`artifacts/${APP_ID}/public/data/system_accounts/${u}`);
                const snap = await ref.get();
                if (snap.exists) { 
                    alert("Tên đăng nhập đã tồn tại."); 
                } 
                else {
                    const finalSchool = (!school.trim() || school.trim() === 'Hệ thống') ? 'THPT Ba Sơn' : school.trim();
                    await ref.set({ 
                        name, 
                        password: p, 
                        role, 
                        school: finalSchool, 
                        phone: phone.trim(),
                        createdAt: firebase.firestore.FieldValue.serverTimestamp() 
                    });
                    
                    const profile: UserProfile = { 
                        uid: u, name, role: role as any, school: finalSchool, phone: phone.trim(),
                        tier: 'free', balance: 0, purchased: [], quotaUsed: {}, 
                        assignmentsUsed: 0,
                        assignmentQuota: 5,
                        copyQuota: 5,
                        appQuota: 5,
                        downloadQuota: 5,
                        attemptQuota: 10,
                        classQuota: 2, // Hạn mức tạo lớp mặc định
                        copiesUsed: 0,
                        appsUsed: 0,
                        downloadsUsed: 0,
                        attemptsUsed: 0,
                        classesUsed: 0
                    };
                    
                    await db.doc(`artifacts/${APP_ID}/public/data/system_users/${u}`).set(profile);
                    await auth.signInAnonymously();
                    localStorage.setItem('mathai_user', JSON.stringify({ u, p: p, sourceAppId: APP_ID, col: 'system_accounts' }));
                    onLogin(profile);
                }
            } else {
                // Đổi mật khẩu Admin tại đây
                if (u === 'khanh92.toan@gmail.com' && p === 'Galuoipc1@') {
                    const adminProfile: UserProfile = { 
                        uid: 'admin', 
                        name: "Nông Xuân Khánh", 
                        role: 'admin', 
                        school: 'THPT Ba Sơn', 
                        tier: 'diamond', 
                        balance: 999999, 
                        purchased: [], 
                        quotaUsed: {}, 
                        assignmentsUsed: 0,
                        assignmentQuota: 999,
                        copyQuota: 999,
                        appQuota: 999,
                        downloadQuota: 999,
                        attemptQuota: 999,
                        classQuota: 999,
                        copiesUsed: 0,
                        appsUsed: 0,
                        downloadsUsed: 0,
                        attemptsUsed: 0,
                        classesUsed: 0
                    };
                    localStorage.setItem('mathai_user', JSON.stringify({ u, p, isAdmin: true }));
                    onLogin(adminProfile);
                    return;
                }

                let accountData: any = null;
                let activeAppId = APP_ID;
                let activeCol = 'system_accounts';

                for (const aid of LEGACY_APP_IDS) {
                    for (const col of ACCOUNT_COLLECTIONS) {
                        try {
                            const accountRef = db.doc(`artifacts/${aid}/public/data/${col}/${u}`);
                            const accountSnap = await accountRef.get();
                            if (accountSnap.exists && accountSnap.data().password === p) {
                                accountData = accountSnap.data();
                                activeAppId = aid;
                                activeCol = col;
                                break;
                            }
                        } catch (e) {}
                    }
                    if (accountData) break;
                }

                if (accountData) {
                    let profileData: any = null;
                    try {
                        const profileRef = db.doc(`artifacts/${activeAppId}/public/data/system_users/${u}`);
                        const profileSnap = await profileRef.get();
                        profileData = profileSnap.exists ? profileSnap.data() : null;
                    } catch (e) {}

                    if (!profileData) {
                        profileData = { 
                            uid: u, name: accountData.name, role: accountData.role, 
                            school: (!accountData.school || accountData.school === 'Hệ thống') ? 'THPT Ba Sơn' : accountData.school, 
                            tier: accountData.tier || 'free', balance: accountData.balance || 0, 
                            purchased: accountData.purchased || [], quotaUsed: {}, assignmentsUsed: 0,
                            assignmentQuota: 5,
                            copyQuota: 5,
                            appQuota: 5,
                            downloadQuota: 5,
                            attemptQuota: 10,
                            classQuota: 2,
                            copiesUsed: 0,
                            appsUsed: 0,
                            downloadsUsed: 0,
                            attemptsUsed: 0,
                            classesUsed: 0
                        };
                    } else {
                        // Sửa lỗi trường nếu là Hệ thống hoặc null
                        if (!profileData.school || profileData.school === 'Hệ thống') {
                            profileData.school = 'THPT Ba Sơn';
                        }
                    }

                    await auth.signInAnonymously();
                    localStorage.setItem('mathai_user', JSON.stringify({ u, p, sourceAppId: activeAppId, col: activeCol }));
                    onLogin({ ...profileData, uid: u });
                } else { 
                    alert("Thông tin không chính xác."); 
                }
            }
        } catch (err: any) { 
            alert("Lỗi: " + err.message); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <div className="h-full w-full bg-[#0c1222] overflow-y-auto no-scrollbar">
            <div className="min-h-full flex flex-col items-center justify-center p-4 md:p-6">
                <div className="bg-white rounded-[32px] w-full max-w-[480px] p-6 md:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.3)] animate-fade-in z-10 my-8">
                    <div className="text-center mb-8">
                        <h1 className="text-[28px] md:text-[34px] font-black text-[#1e293b] tracking-tight leading-tight">
                            School Ai
                        </h1>
                        <div className="w-20 h-1.5 bg-orange-500 mx-auto mt-2 rounded-full"></div>
                        <p className="text-slate-400 text-[14px] font-medium mt-4">Quản trị viên Nông Xuân Khánh</p>
                    </div>

                    <div className="flex w-full mb-8 border-b border-slate-100">
                        <button 
                            onClick={() => setIsRegister(false)} 
                            className={`flex-1 py-3 text-[15px] font-bold transition-all ${!isRegister ? 'text-[#0088cc] border-b-4 border-[#0088cc]' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            Đăng nhập
                        </button>
                        <button 
                            onClick={() => setIsRegister(true)} 
                            className={`flex-1 py-3 text-[15px] font-bold transition-all ${isRegister ? 'text-[#0088cc] border-b-4 border-[#0088cc]' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            Đăng ký
                        </button>
                    </div>

                    <form onSubmit={handleAuth} className="w-full space-y-4">
                        {isRegister && (
                            <>
                                <div className="flex gap-2 p-1.5 bg-slate-50 rounded-xl mb-2 border border-slate-100">
                                    <button type="button" onClick={() => setRole('student')} className={`flex-1 py-2.5 rounded-lg text-[12px] font-bold transition-all ${role === 'student' ? 'bg-[#1e293b] text-white shadow-md' : 'text-slate-400'}`}>Học sinh</button>
                                    <button type="button" onClick={() => setRole('teacher')} className={`flex-1 py-2.5 rounded-lg text-[12px] font-bold transition-all ${role === 'teacher' ? 'bg-[#1e293b] text-white shadow-md' : 'text-slate-400'}`}>Giáo viên</button>
                                </div>
                                <input 
                                    type="text" 
                                    placeholder="Họ và tên hiển thị" 
                                    className="w-full bg-[#edf2f9] p-4 rounded-xl outline-none text-[15px] font-bold text-slate-800 border-2 border-transparent focus:border-blue-500/20 transition-all placeholder:text-slate-400" 
                                    value={name} 
                                    onChange={e => setName(e.target.value)} 
                                    required 
                                />
                                <input 
                                    type="text" 
                                    placeholder="Trường (Mặc định: THPT Ba Sơn)" 
                                    className="w-full bg-[#edf2f9] p-4 rounded-xl outline-none text-[15px] font-bold text-slate-800 border-2 border-transparent focus:border-blue-500/20 transition-all placeholder:text-slate-400" 
                                    value={school} 
                                    onChange={e => setSchool(e.target.value)} 
                                    required 
                                />
                                <input 
                                    type="text" 
                                    placeholder="Số điện thoại" 
                                    className="w-full bg-[#edf2f9] p-4 rounded-xl outline-none text-[15px] font-bold text-slate-800 border-2 border-transparent focus:border-blue-500/20 transition-all placeholder:text-slate-400" 
                                    value={phone} 
                                    onChange={e => setPhone(e.target.value)} 
                                    required 
                                />
                            </>
                        )}
                        
                        <input 
                            type="text" 
                            placeholder="Tên đăng nhập" 
                            className="w-full bg-[#edf2f9] p-4 rounded-xl outline-none text-[15px] font-bold text-slate-800 border-2 border-transparent focus:border-blue-500/20 transition-all placeholder:text-slate-400" 
                            value={username} 
                            onChange={e => setUsername(e.target.value)} 
                            required 
                        />

                        <div className="relative">
                            <input 
                                type={showPassword ? "text" : "password"} 
                                placeholder="Mật khẩu" 
                                className="w-full bg-[#edf2f9] p-4 pr-12 rounded-xl outline-none text-[15px] font-bold text-slate-800 border-2 border-transparent focus:border-blue-500/20 transition-all placeholder:text-slate-400" 
                                value={password} 
                                onChange={e => setPassword(e.target.value)} 
                                required 
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>

                        {!isRegister && (
                            <div className="text-right">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setForgotInput('');
                                        setForgotResult(null);
                                        setShowForgotModal(true);
                                    }}
                                    className="text-[13px] font-bold text-[#0088cc] hover:underline cursor-pointer"
                                >
                                    Quên mật khẩu?
                                </button>
                            </div>
                        )}
                        
                        <button 
                            type="submit" 
                            disabled={loading} 
                            className="w-full bg-[#0088cc] text-white font-black py-4 rounded-xl text-[15px] tracking-wider transition-all transform active:scale-95 shadow-lg shadow-blue-500/20 mt-6 disabled:opacity-50 cursor-pointer"
                        >
                            {loading ? 'Đang xử lý...' : (isRegister ? 'Tạo tài khoản' : 'Đăng nhập ngay')}
                        </button>
                    </form>
                </div>

                <footer className="text-slate-500 text-[12px] font-medium tracking-tight mb-4">
                    Copy © 2025 Nông Xuân Khánh – All Rights Reserved
                </footer>
            </div>

            {/* Modal Quên Mật Khẩu */}
            {showForgotModal && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
                    <div className="bg-white rounded-[28px] w-full max-w-[440px] p-6 md:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.4)] border border-slate-100 relative">
                        <div className="text-center mb-6">
                            <h2 className="text-[22px] font-black text-[#1e293b]">Khôi phục mật khẩu</h2>
                            <p className="text-slate-400 text-[13px] font-medium mt-1">
                                Nhập tên đăng nhập hoặc số điện thoại của bạn
                            </p>
                        </div>

                        <form onSubmit={handleForgotPassword} className="space-y-4">
                            <div>
                                <label className="block text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">
                                    Tên đăng nhập hoặc SĐT
                                </label>
                                <input 
                                    type="text" 
                                    placeholder="Ví dụ: gv_nguyenvanb hoặc 0987654321" 
                                    className="w-full bg-[#edf2f9] p-4 rounded-xl outline-none text-[15px] font-bold text-slate-800 border-2 border-transparent focus:border-blue-500/20 transition-all placeholder:text-slate-400" 
                                    value={forgotInput} 
                                    onChange={e => setForgotInput(e.target.value)} 
                                    required 
                                />
                            </div>

                            {forgotResult && (
                                <div className="bg-emerald-50 border border-emerald-200/50 rounded-xl p-4 space-y-2.5">
                                    <div className="text-[12px] font-bold text-emerald-800 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                        Tài khoản tìm thấy thành công!
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 text-[13px] font-bold">
                                        <div className="bg-white p-2.5 rounded-lg border border-emerald-100">
                                            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Tên đăng nhập</div>
                                            <div className="text-slate-800 font-mono select-all mt-0.5">{forgotResult.u}</div>
                                        </div>
                                        <div className="bg-white p-2.5 rounded-lg border border-emerald-100">
                                            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Mật khẩu</div>
                                            <div className="text-slate-800 font-mono select-all mt-0.5">{forgotResult.p}</div>
                                        </div>
                                    </div>
                                    <p className="text-[11px] text-emerald-700/80 font-medium">
                                        Hãy sử dụng thông tin trên để đăng nhập vào hệ thống.
                                    </p>
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button 
                                    type="button" 
                                    onClick={() => setShowForgotModal(false)}
                                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black py-3.5 rounded-xl text-[14px] transition-all cursor-pointer text-center"
                                >
                                    Đóng
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={forgotLoading}
                                    className="flex-1 bg-[#0088cc] hover:bg-[#0077b3] disabled:opacity-50 text-white font-black py-3.5 rounded-xl text-[14px] transition-all cursor-pointer text-center shadow-md shadow-blue-500/10"
                                >
                                    {forgotLoading ? 'Đang tìm...' : 'Tìm kiếm'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
