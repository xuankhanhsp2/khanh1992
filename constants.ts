
import { SubjectChapters } from "./types";

export const APP_ID = 'math-happiness-system-v1'; 

export const LEGACY_APP_IDS = [
    'math-happiness-system-v1', 'math-happiness-system', 'default-app-id', 
    'math-learning-system', 'math-happiness', 'toanhoc-6787f',
    'math-ai-pro', 'happiness-school-v1', 'happiness-school-v2',
    'math-learning-pro', 'online-math-system', 'math-education-v1',
    'smart-learning-v1', 'math-v2'
];

export const ACCOUNT_COLLECTIONS = ['system_accounts', 'users', 'accounts'];

export const POTENTIAL_COLLECTIONS = [
    'math_resources', 'math_resources_v2', 'resources', 'all_resources',
    'exams', 'math_exams', 'exam_bank', 'test_bank', 'practice_tests',
    'shared_documents', 'documents', 'library', 'bank', 'exam_resources',
    'math_games', 'games', 'apps', 'tests', 'de_thi', 'kiem_tra', 'on_tap',
    'de_cuong', 'hoc_lieu'
];

export const SUBJECTS = [
    { id: 'Toan', name: 'Toán' },
    { id: 'Ly', name: 'Vật lý' },
    { id: 'Hoa', name: 'Hóa học' },
    { id: 'Sinh', name: 'Sinh học' },
    { id: 'Su', name: 'Lịch sử' },
    { id: 'Dia', name: 'Địa lí' },
    { id: 'Van', name: 'Ngữ văn' },
    { id: 'Anh', name: 'Tiếng Anh' },
    { id: 'Tin', name: 'Tin học' },
    { id: 'Khac', name: 'Môn khác' }
];

const COMMON_REVIEWS = ["Ôn tập giữa học kỳ 1", "Ôn tập học kỳ 1", "Ôn tập giữa học kỳ 2", "Ôn tập học kỳ 2"];

export const SUBJECT_CHAPTERS: SubjectChapters = {
    'Toan': {
        '10': { 
            'Ket Noi': ["Chương 1: Mệnh đề và tập hợp", "Chương 2: Bất phương trình và hệ bất phương trình bậc nhất hai ẩn", "Chương 3: Hệ thức lượng trong tam giác", "Chương 4: Vectơ", "Chương 5: Các số đặc trưng của mẫu số liệu không ghép nhóm", "Chương 6: Hàm số, đồ thị và ứng dụng", "Chương 7: Phương pháp tọa độ trong mặt phẳng", "Chương 8: Đại số tổ hợp", "Chương 9: Tính xác suất theo định nghĩa cổ điển", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Mệnh đề toán học. Tập hợp", "Chương 2: Bất phương trình và hệ bất phương trình bậc nhất hai ẩn", "Chương 3: Hàm số bậc hai và đồ thị", "Chương 4: Hệ thức lượng trong tam giác", "Chương 5: Vectơ", "Chương 6: Thống kê", "Chương 7: Phương pháp tọa độ trong mặt phẳng", "Chương 8: Đại số tổ hợp", "Chương 9: Xác suất", ...COMMON_REVIEWS]
        },
        '11': { 
            'Ket Noi': ["Chương 1: Hàm số lượng giác và phương trình lượng giác", "Chương 2: Dãy số, cấp số cộng và cấp số nhân", "Chương 3: Các số đặc trưng đo xu thế trung tâm của mẫu số liệu ghép nhóm", "Chương 4: Quan hệ song song trong không gian", "Chương 5: Giới hạn, hàm số liên tục", "Chương 6: Hàm số mũ và hàm số lôgarit", "Chương 7: Quan hệ vuông góc trong không gian", "Chương 8: Quy tắc tính xác suất", "Chương 9: Đạo hàm", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Hàm số lượng giác và phương trình lượng giác", "Chương 2: Dãy số. Cấp số cộng và cấp số nhân", "Chương 3: Giới hạn. Hàm số liên tục", "Chương 4: Đường thẳng và mặt phẳng trong không gian. Quan hệ song song", "Chương 5: Một số yếu tố thống kê và xác suất", "Chương 6: Hàm số mũ và hàm số lôgarit", "Chương 7: Đạo hàm", "Chương 8: Quan hệ vuông góc trong không gian", ...COMMON_REVIEWS]
        },
        '12': { 
            'Ket Noi': ["Chương 1: Ứng dụng đạo hàm khảo sát hàm số", "Chương 2: Vectơ và hệ tọa độ trong không gian", "Chương 3: Các số đặc trưng đo mức độ phân tán số liệu ghép nhóm", "Chương 4: Nguyên hàm và tích phân", "Chương 5: Phương pháp tọa độ trong không gian", "Chương 6: Xác suất có điều kiện", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"],
            'Canh Dieu': ["Chương 1: Ứng dụng đạo hàm khảo sát hàm số", "Chương 2: Tọa độ vectơ trong không gian", "Chương 3: Các số đặc trưng đo mức độ phân tán số liệu", "Chương 4: Nguyên hàm và tích phân", "Chương 5: Phương trình đường thẳng và mặt phẳng", "Chương 6: Một số yếu tố xác suất", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"]
        }
    },
    'Ly': {
        '10': { 
            'Ket Noi': ["Chương 1: Mở đầu", "Chương 2: Động học", "Chương 3: Động lực học", "Chương 4: Năng lượng, công, công suất", "Chương 5: Động lượng", "Chương 6: Chuyển động tròn", "Chương 7: Biến dạng của vật rắn", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Mô tả chuyển động", "Chương 2: Lực và chuyển động", "Chương 3: Năng lượng", "Chương 4: Động lượng", "Chương 5: Chuyển động tròn và biến dạng", ...COMMON_REVIEWS]
        },
        '11': { 
            'Ket Noi': ["Chương 1: Dao động", "Chương 2: Sóng", "Chương 3: Điện trường", "Chương 4: Dòng điện không đổi", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Dao động", "Chương 2: Sóng", "Chương 3: Điện trường", "Chương 4: Dòng điện", ...COMMON_REVIEWS]
        },
        '12': { 
            'Ket Noi': ["Chương 1: Vật lý nhiệt", "Chương 2: Khí lý tưởng", "Chương 3: Từ trường", "Chương 4: Vật lý hạt nhân", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"],
            'Canh Dieu': ["Chương 1: Vật lý nhiệt", "Chương 2: Khí lý tưởng", "Chương 3: Từ trường", "Chương 4: Vật lý hạt nhân", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"]
        }
    },
    'Hoa': {
        '10': { 
            'Ket Noi': ["Chương 1: Cấu tạo nguyên tử", "Chương 2: Bảng tuần hoàn", "Chương 3: Liên kết hóa học", "Chương 4: Phản ứng oxi hóa - khử", "Chương 5: Năng lượng hóa học", "Chương 6: Tốc độ phản ứng", "Chương 7: Nguyên tố nhóm VIIA", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Cấu tạo nguyên tử", "Chương 2: Bảng tuần hoàn", "Chương 3: Liên kết hóa học", "Chương 4: Phản ứng oxi hóa - khử", "Chương 5: Năng lượng hóa học", "Chương 6: Tốc độ phản ứng", "Chương 7: Nguyên tố nhóm VIIA", ...COMMON_REVIEWS]
        },
        '11': { 
            'Ket Noi': ["Chương 1: Cân bằng hóa học", "Chương 2: Nitrogen – sulfur", "Chương 3: Đại cương về hóa học hữu cơ", "Chương 4: Hydrocarbon", "Chương 5: Dẫn xuất halogen – alcohol – phenol", "Chương 6: Hợp chất carbonyl – carboxylic acid", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Cân bằng hóa học", "Chương 2: Nitơ và Lưu huỳnh", "Chương 3: Đại cương hóa học hữu cơ", "Chương 4: Hydrocarbon", "Chương 5: Dẫn xuất halogen - Alcohol - Phenol", "Chương 6: Hợp chất carbonyl - Carboxylic acid", ...COMMON_REVIEWS]
        },
        '12': { 
            'Ket Noi': ["Chương 1: Ester – lipid", "Chương 2: Carbohydrate", "Chương 3: Hợp chất chứa nitrogen", "Chương 4: Polymer", "Chương 5: Pin điện và điện phân", "Chương 6: Đại cương về kim loại", "Chương 7: Nguyên tố nhóm d và nhóm f", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"],
            'Canh Dieu': ["Chương 1: Ester – Lipid", "Chương 2: Carbohydrate", "Chương 3: Hợp chất chứa Nitrogen", "Chương 4: Polymer", "Chương 5: Pin điện và Điện phân", "Chương 6: Đại cương kim loại", "Chương 7: Nguyên tố nhóm d và f", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"]
        }
    },
    'Sinh': {
        '10': { 
            'Ket Noi': ["Chương 1: Thành phần hóa học tế bào", "Chương 2: Cấu trúc tế bào", "Chương 3: Trao đổi chất và chuyển hóa năng lượng", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Giới thiệu chương trình môn Sinh học", "Chương 2: Các cấp độ tổ chức của thế giới sống", "Chương 3: Giới thiệu chung về tế bào", ...COMMON_REVIEWS]
        },
        '11': { 
            'Ket Noi': ["Chương 1: Cảm ứng ở sinh vật", "Chương 2: Trao đổi chất và chuyển hóa năng lượng", "Chương 3: Sinh trưởng và phát triển", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Trao đổi chất và chuyển hóa năng lượng", "Chương 2: Cảm ứng ở sinh vật", "Chương 3: Sinh trưởng và phát triển", ...COMMON_REVIEWS]
        },
        '12': { 
            'Ket Noi': ["Chương 1: Di truyền học", "Chương 2: Tiến hóa", "Chương 3: Sinh thái học", "Chương 4: Sinh học ứng dụng", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"],
            'Canh Dieu': ["Chương 1: Di truyền học", "Chương 2: Tiến hóa", "Chương 3: Sinh thái học", "Chương 4: Sinh học ứng dụng", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"]
        }
    },
    'Su': {
        '10': { 
            'Ket Noi': ["Chương 1: Lịch sử và sử học", "Chương 2: Văn minh thế giới thời cổ - trung đại", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Lịch sử và Sử học", "Chương 2: Một số nền văn minh thế giới", ...COMMON_REVIEWS]
        },
        '11': { 
            'Ket Noi': ["Chương 1: Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản", "Chương 2: Chủ nghĩa xã hội từ 1917 đến nay", ...COMMON_REVIEWS],
            'Canh Dieu': ["Chương 1: Cách mạng tư sản và sự phát triển của CNTB", "Chương 2: Chủ nghĩa xã hội từ 1917 đến nay", ...COMMON_REVIEWS]
        },
        '12': { 
            'Ket Noi': ["Chương 1: Thế giới trong và sau chiến tranh lạnh", "Chương 2: ASEAN: Những chặng đường phát triển", "Chương 3: Cách mạng tháng Tám và cuộc kháng chiến chống Pháp", "Chương 4: Cuộc kháng chiến chống Mỹ cứu nước", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"],
            'Canh Dieu': ["Chương 1: Thế giới trong và sau chiến tranh lạnh", "Chương 2: ASEAN", "Chương 3: Cách mạng tháng Tám và kháng chiến chống Pháp", "Chương 4: Kháng chiến chống Mỹ", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"]
        }
    },
    'Dia': {
        '10': { 'Ket Noi': ["Chương 1: Sử dụng bản đồ", "Chương 2: Trái đất", "Chương 3: Cấu trúc của trái đất", ...COMMON_REVIEWS], 'Canh Dieu': ["Chương 1: Sử dụng bản đồ", "Chương 2: Trái đất", "Chương 3: Thạch quyển", ...COMMON_REVIEWS] },
        '11': { 'Ket Noi': ["Chương 1: Một số vấn đề kinh tế - xã hội thế giới", "Chương 2: Địa lí khu vực và quốc gia", ...COMMON_REVIEWS], 'Canh Dieu': ["Chương 1: Một số vấn đề KT-XH thế giới", "Chương 2: Địa lí khu vực và quốc gia", ...COMMON_REVIEWS] },
        '12': { 'Ket Noi': ["Chương 1: Địa lí tự nhiên Việt Nam", "Chương 2: Địa lí dân cư Việt Nam", "Chương 3: Địa lí các ngành kinh tế", "Chương 4: Địa lí các vùng kinh tế", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"], 'Canh Dieu': ["Chương 1: Địa lí tự nhiên VN", "Chương 2: Địa lí dân cư VN", "Chương 3: Địa lí các ngành kinh tế", "Chương 4: Địa lí các vùng kinh tế", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"] }
    },
    'Van': {
        '10': { 'Ket Noi': ["Chương 1: Sức hấp dẫn của truyện kể", "Chương 2: Vẻ đẹp của thơ ca", ...COMMON_REVIEWS], 'Canh Dieu': ["Chương 1: Truyện và tiểu thuyết", "Chương 2: Thơ", ...COMMON_REVIEWS] },
        '11': { 'Ket Noi': ["Chương 1: Câu chuyện và điểm nhìn trong truyện", "Chương 2: Cấu tứ và hình ảnh trong thơ trữ tình", ...COMMON_REVIEWS], 'Canh Dieu': ["Chương 1: Truyện ngắn và tiểu thuyết", "Chương 2: Thơ trữ tình", ...COMMON_REVIEWS] },
        '12': { 'Ket Noi': ["Chương 1: Văn học hiện đại Việt Nam", "Chương 2: Làm văn thuyết minh", "Chương 3: Văn học nước ngoài", "Chương 4: Nghị luận xã hội", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"], 'Canh Dieu': ["Chương 1: Văn học hiện đại Việt Nam", "Chương 2: Làm văn thuyết minh", "Chương 3: Văn học nước ngoài", "Chương 4: Nghị luận xã hội", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"] }
    },
    'Anh': {
        '10': { 'Ket Noi': ["Unit 1: Family life", "Unit 2: Humans and the environment", ...COMMON_REVIEWS], 'Canh Dieu': ["Unit 1: Family Life", "Unit 2: Entertainment", ...COMMON_REVIEWS] },
        '11': { 'Ket Noi': ["Unit 1: A long and healthy life", "Unit 2: The generation gap", ...COMMON_REVIEWS], 'Canh Dieu': ["Unit 1: Health", "Unit 2: Relationships", ...COMMON_REVIEWS] },
        '12': { 'Ket Noi': ["Unit 1: Life stories", "Unit 2: Urbanisation", "Unit 3: The green movement", "Unit 4: The mass media", "Unit 5: Cultural identity", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"], 'Canh Dieu': ["Unit 1: Life stories", "Unit 2: Urbanisation", "Unit 3: Green movement", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"] }
    },
    'Tin': {
        '10': { 'Ket Noi': ["Chương 1: Máy tính và xã hội tri thức", "Chương 2: Mạng máy tính và internet", "Chương 3: Đạo đức, pháp luật và văn hóa trong môi trường số", "Chương 4: Ứng dụng tin học", "Chương 5: Giải quyết vấn đề với sự trợ giúp của máy tính", ...COMMON_REVIEWS], 'Canh Dieu': ["Chương 1: Máy tính và xã hội tri thức", "Chương 2: Mạng máy tính và Internet", ...COMMON_REVIEWS] },
        '11': { 'Ket Noi': ["Chương 1: Hệ điều hành và phần mềm ứng dụng", "Chương 2: Tổ chức lưu trữ và tìm kiếm thông tin", "Chương 3: Đạo đức, pháp luật và văn hóa trong môi trường số", "Chương 4: Giới thiệu các hệ cơ sở dữ liệu", "Chương 5: Hướng nghiệp với tin học", ...COMMON_REVIEWS], 'Canh Dieu': ["Chương 1: Hệ điều hành và phần mềm ứng dụng", "Chương 2: Tổ chức lưu trữ", ...COMMON_REVIEWS] },
        '12': { 'Ket Noi': ["Chương 1: Mạng máy tính và internet", "Chương 2: Các hệ cơ sở dữ liệu quan hệ", "Chương 3: Giải quyết vấn đề với máy tính", "Chương 4: Giới thiệu nghề nghiệp tin học", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"], 'Canh Dieu': ["Chương 1: Mạng máy tính và Internet", "Chương 2: CSDL", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"] }
    },
    'Khac': {
        '10': { 'Ket Noi': ["Giáo dục Kinh tế và Pháp luật", "Công nghệ", "Giáo dục Quốc phòng và An ninh", "Hoạt động trải nghiệm, hướng nghiệp", "Nghệ thuật (Âm nhạc/Mỹ thuật)", "Tài liệu chung", ...COMMON_REVIEWS], 'Canh Dieu': ["Giáo dục KT-PL", "Công nghệ", "GDQP-AN", ...COMMON_REVIEWS] },
        '11': { 'Ket Noi': ["Giáo dục Kinh tế và Pháp luật", "Công nghệ", "Giáo dục Quốc phòng và An ninh", "Hoạt động trải nghiệm, hướng nghiệp", "Nghệ thuật (Âm nhạc/Mỹ thuật)", "Tài liệu chung", ...COMMON_REVIEWS], 'Canh Dieu': ["Giáo dục KT-PL", "Công nghệ", "GDQP-AN", ...COMMON_REVIEWS] },
        '12': { 'Ket Noi': ["Giáo dục Kinh tế và Pháp luật", "Công nghệ", "Giáo dục Quốc phòng và An ninh", "Hoạt động trải nghiệm, hướng nghiệp", "Nghệ thuật (Âm nhạc/Mỹ thuật)", "Tài liệu chung", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"], 'Canh Dieu': ["Giáo dục KT-PL", "Công nghệ", "GDQP-AN", ...COMMON_REVIEWS, "Ôn thi tốt nghiệp THPT"] }
    }
};
