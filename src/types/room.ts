export type RoomRole = 'presenter' | 'audience' | 'smartboard';

export type AnnotationColor = 'red' | 'yellow' | 'blue';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface AnnotationStroke {
  id: string;
  page: number;
  color: AnnotationColor;
  width: number;
  points: NormalizedPoint[];
  createdAt: number;
}

export interface LaserState {
  active: boolean;
  x: number;
  y: number;
  page: number;
  updatedAt: number;
}

export type ReactionType = 'like' | 'aha' | 'question';

export interface ReactionEvent {
  id: string;
  type: ReactionType;
  createdAt: number;
}

export interface QuestionItem {
  id: string;
  text: string;
  author: string;
  createdAt: number;
  answered?: boolean;
}

export type PollType = 'abcd' | 'yesno';

export interface PollState {
  id: string;
  active: boolean;
  type: PollType;
  prompt: string;
  options: string[];
  votes: Record<string, number>;
  voters: Record<string, string>;
  createdAt: number;
  closedAt?: number;
}

export interface RoomState {
  roomId: string;
  title: string;
  pdfUrl: string;
  fileId: string;
  fileName: string;
  totalPages: number;
  currentPage: number;
  pin?: string;
  allowFreeBrowse: boolean;
  focusMode: boolean;
  allowDownload: boolean;
  laser: LaserState;
  annotations: Record<string, AnnotationStroke[]>;
  speakerNotes: Record<string, string>;
  questions: QuestionItem[];
  projectedQuestionId: string | null;
  poll: PollState | null;
  recentReactions: ReactionEvent[];
  connectedCount: number;
  createdAt: number;
  updatedAt: number;
}

export type RoomAction =
  | { type: 'SET_PAGE'; page: number }
  | { type: 'SET_TOTAL_PAGES'; totalPages: number }
  | { type: 'SET_FREE_BROWSE'; allowFreeBrowse: boolean }
  | { type: 'SET_FOCUS_MODE'; focusMode: boolean }
  | { type: 'SET_ALLOW_DOWNLOAD'; allowDownload: boolean }
  | { type: 'SET_LASER'; laser: LaserState }
  | { type: 'ADD_STROKE'; stroke: AnnotationStroke }
  | { type: 'CLEAR_ANNOTATIONS'; page: number }
  | { type: 'SET_SPEAKER_NOTE'; page: number; note: string }
  | { type: 'ADD_REACTION'; reactionType: ReactionType }
  | { type: 'SUBMIT_QUESTION'; text: string; author: string }
  | { type: 'PROJECT_QUESTION'; questionId: string | null }
  | { type: 'TOGGLE_QUESTION_ANSWERED'; questionId: string }
  | { type: 'START_POLL'; pollType: PollType; prompt?: string }
  | { type: 'VOTE_POLL'; pollId: string; option: string; voterId: string }
  | { type: 'CLOSE_POLL' }
  | { type: 'CLEAR_POLL' };

export const REACTION_META: Record<
  ReactionType,
  { emoji: string; label: string; color: string }
> = {
  like: { emoji: '👍', label: '讚', color: 'bg-blue-500/15 text-blue-200 border-blue-400/30' },
  aha: { emoji: '💡', label: '懂了', color: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
  question: { emoji: '❓', label: '有疑問', color: 'bg-rose-500/15 text-rose-200 border-rose-400/30' },
};

export const ANNOTATION_COLOR_STYLE: Record<
  AnnotationColor,
  { label: string; stroke: string; hex: string; alpha: number; lineWidth: number }
> = {
  red: { label: '紅色畫筆', stroke: '#EF4444', hex: '#EF4444', alpha: 0.92, lineWidth: 0.0045 },
  yellow: { label: '黃色螢光筆', stroke: '#FACC15', hex: '#FACC15', alpha: 0.45, lineWidth: 0.014 },
  blue: { label: '藍色畫筆', stroke: '#3B82F6', hex: '#3B82F6', alpha: 0.92, lineWidth: 0.0045 },
};
