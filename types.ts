
export type UserRole = 'student' | 'teacher' | 'admin';

export interface UserProfile {
  uid: string;
  username?: string;
  password?: string;
  name: string;
  role: UserRole;
  school?: string;
  phone?: string;
  avatarUrl?: string;
  photoUrl?: string;
  tier: 'free' | 'basic' | 'gold' | 'diamond' | 'student_vip';
  balance: number;
  purchased: string[];
  
  // Chi tiết hạn mức (Quotas)
  assignmentQuota: number;      // Số lượt giao bài
  copyQuota: number;            // Số lượt sao chép đề
  appQuota: number;             // Số lượt dùng app/game
  downloadQuota: number;        // Số lượt tải tài liệu
  attemptQuota: number;         // Số lượt làm bài
  classQuota: number;           // Số lớp được tạo
  
  // Theo dõi sử dụng thực tế
  assignmentsUsed: number;
  copiesUsed: number;
  appsUsed: number;
  downloadsUsed: number;
  attemptsUsed: number;
  classesUsed: number;

  quotaUsed: Record<string, any>;
  lastAssignmentReset?: any;
  subscriptionEnd?: any;
  lastActive?: any;
  _appSource?: string;
  canAddResources?: boolean;
  canAddFolders?: boolean;
  canAddMockTests?: boolean;
}

export interface VipPackage {
  id: string;
  name: string;
  price: number;
  durationDays: number;     // Thời hạn sử dụng
  assignmentQuota: number;  // Hạn mức giao bài
  copyQuota: number;        // Hạn mức sao chép
  appQuota: number;         // Hạn mức dùng app
  downloadQuota: number;     // Hạn mức tải tài liệu
  attemptQuota: number;     // Hạn mức làm bài
  classQuota: number;       // Hạn mức tạo lớp
  updatedAt?: any;
}

export interface ResourceAttempt {
  id: string;
  userId: string;
  resourceId: string;
  resourceTitle: string;
  timeSpent: number;
  score: number;
  createdAt: any;
}

export interface ClassData {
  id: string;
  name: string;
  teacherId: string;
  teacherName: string;
  teacherPhone?: string;
  students: string[];
  gradebookUrl?: string;
  classFundUrl?: string; 
  isHomeroom?: boolean; 
  homeroomInfo?: Record<string, StudentHomeroomInfo>; 
  studentGradebooks?: Record<string, string>;
  createdAt: any;
}

export interface StudentHomeroomInfo {
  fullName: string;
  dob: string;
  gender: 'Nam' | 'Nữ';
  ethnicity: string;
  homeTown: string; 
  idNumber: string;
  idDate: string;
  phone: string;
  isPoor: boolean;
  isNearPoor: boolean;
  isSpecialVillage: boolean;
  distance: string;
  lodgingStatus: 'Ở trọ' | 'Đi về';
  fatherName: string;
  fatherPhone: string;
  motherName: string;
  motherPhone: string;
  motherDeceased: boolean;
  fatherDeceased: boolean;
}

export interface SubjectChapters {
    [subject: string]: {
        [grade: string]: {
            [series: string]: string[];
        };
    };
}

export interface UpgradeRequest {
    id: string;
    userId: string;
    userName: string;
    packageId: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: any;
}

export interface LiveRoom { 
  id: string; 
  name: string; 
  teacherId: string; 
  teacherName: string; 
  currentResource?: string; 
  meetLink?: string; 
  password?: string; 
  requireApproval?: boolean; 
  coHosts?: string[];
  allowedSharerUid?: string | null;
  presentationDoc?: { name: string; url?: string; type: string; embedUrl?: string; totalPages?: number } | null;
  currentSlidePage?: number;
  createdAt: any; 
}
export interface Game { id: string; title: string; thumb: string; url: string; downloadUrl?: string; price: number; uploaderId: string; category?: string; iconUrl?: string; hideTitle?: boolean; createdAt: any; }
export interface Resource { id: string; title: string; embedUrl?: string; sheetUrl?: string; downloadUrl?: string; originalLink?: string; resultLink?: string; price: number; category: 'exam' | 'lesson' | 'online_lecture' | 'lesson_plan' | 'document'; grade: string; series: string; chapter: string | null; subChapter?: string | null; subject: string; schoolYear?: string; userId: string; userName?: string; school?: string; viewCount: number; createdAt: any; }
export interface SharedDocument { id: string; title: string; url: string; thumb: string; downloadUrl?: string; price: number; uploaderId: string; userName?: string; school?: string; schoolYear?: string; iconColor?: string; iconName?: string; iconUrl?: string; createdAt: any; }

export interface DirectMessage {
    id: string;
    conversationId: string;
    senderId: string;
    senderName: string;
    senderRole?: string;
    receiverId: string;
    receiverName?: string;
    content: string;
    imageUrl?: string;
    readByAdmin?: boolean;
    readByUser?: boolean;
    reactions?: Record<string, string[]>;
    createdAt: any;
}
