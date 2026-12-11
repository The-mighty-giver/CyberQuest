export type UserRole = 'ceo' | 'instructor' | 'student';

export interface User {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  avatar_color: string;
  xp: number;
  level: number;
  created_at: string;
}

export interface Achievement {
  badge_key: string;
  title: string;
  description: string;
  icon: string;
  earned_at: string;
}

export interface ChallengeFile {
  id: string;
  original_name?: string;
  display_name: string;
  virtual_folder: string;
  mime_type: string;
  file_size: number;
  description: string;
  allow_download: boolean;
  sha256_hash: string;
  uploaded_at: string;
}

export interface ChallengeHint {
  id: string;
  title: string;
  content: string | null;
  xp_cost: number;
  unlocked?: boolean;
  sort_order?: number;
}

export interface ChallengeObjective {
  id: string;
  tempId?: string;
  title: string;
  prompt: string;
  objective_type: 'flag' | 'question' | 'action';
  expected_answer?: string | null;
  case_sensitive?: boolean;
  xp_reward: number;
  completed?: boolean;
}

export interface ChallengeFlag {
  id?: string;
  label: string;
  flag_value: string;
  case_sensitive: boolean;
  normalize_whitespace: boolean;
  xp_portion?: number | null;
  objective_id?: string | null;
}

export interface ChallengeProgress {
  status: 'not_started' | 'in_progress' | 'completed';
  started_at: string | null;
  completed_at: string | null;
  attempts_used: number;
  solved_flags: string[];
  solved_objectives: string[];
  xp_earned: number;
}

export interface Challenge {
  id: string;
  title: string;
  slug: string;
  description: string;
  story: string;
  instructions: string;
  category: string;
  difficulty: 'Beginner' | 'Easy' | 'Medium' | 'Hard' | 'Expert';
  challenge_type: string;
  xp_reward: number;
  time_limit_minutes: number | null;
  max_attempts: number | null;
  flag_format: string;
  partial_credit: boolean;
  sort_order: number;
  is_published: boolean;
  flags_count?: number;
  files: ChallengeFile[];
  hints: ChallengeHint[];
  objectives: ChallengeObjective[];
  flags?: ChallengeFlag[];
  progress?: ChallengeProgress;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  display_name: string;
  avatar_color: string;
  xp: number;
  level: number;
  completedCount: number;
  successRate: number;
  badgeCount: number;
}

export interface WiresharkPacket {
  no: number;
  time: number;
  length: number;
  srcMac: string;
  dstMac: string;
  src: string;
  dst: string;
  srcPort: number | null;
  dstPort: number | null;
  protocol: string;
  info: string;
  payloadText: string;
  payloadHex: string;
  tcpStream: number | null;
  layers: Record<string, any>;
}

export interface TerminalUiAction {
  type: 'wireshark' | 'hexedit';
  filename: string;
  format?: string;
  packets?: WiresharkPacket[];
  streams?: Record<number, string>;
  totalSize?: number;
  dataBase64?: string;
}

export const CATEGORIES = [
  'Linux Fundamentals',
  'Digital Forensics',
  'File Analysis',
  'Image Forensics',
  'Metadata Analysis',
  'Network Forensics',
  'Memory Forensics',
  'Disk Forensics',
  'Steganography',
  'Cryptography',
  'OSINT',
  'Web Security',
  'Reverse Engineering',
] as const;

export const CHALLENGE_TYPES = [
  { value: 'file-based', label: 'File-Based Investigation' },
  { value: 'terminal-only', label: 'Terminal-Only Challenge' },
  { value: 'multi-evidence', label: 'Multiple Evidence Investigation' },
  { value: 'qa', label: 'Questions & Answers' },
  { value: 'flag-based', label: 'Flag-Based Mission' },
  { value: 'multi-stage', label: 'Multi-Stage / Multi-Flag' },
] as const;

export const DIFFICULTIES = ['Beginner', 'Easy', 'Medium', 'Hard', 'Expert'] as const;
