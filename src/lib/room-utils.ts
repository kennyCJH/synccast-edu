import type { RoomAction, RoomState } from '@/types/room';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomId(length = 6): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return result;
}

export function normalizeRoomId(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

export function createId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createInitialRoomState(params: {
  roomId: string;
  title: string;
  pdfUrl: string;
  fileId: string;
  fileName: string;
  totalPages: number;
  pin?: string;
  speakerNotes?: Record<string, string>;
}): RoomState {
  const now = Date.now();
  return {
    roomId: params.roomId,
    title: params.title,
    pdfUrl: params.pdfUrl,
    fileId: params.fileId,
    fileName: params.fileName,
    totalPages: Math.max(1, params.totalPages),
    currentPage: 1,
    pin: params.pin?.trim() || '',
    allowFreeBrowse: false,
    focusMode: false,
    allowDownload: false,
    laser: {
      active: false,
      x: 0.5,
      y: 0.5,
      page: 1,
      updatedAt: now,
    },
    annotations: {},
    speakerNotes: params.speakerNotes ?? {},
    questions: [],
    projectedQuestionId: null,
    poll: null,
    recentReactions: [],
    connectedCount: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export function applyRoomAction(state: RoomState, action: RoomAction): RoomState {
  const now = Date.now();

  switch (action.type) {
    case 'SET_PAGE': {
      const clamped = Math.max(1, Math.min(state.totalPages, Math.floor(action.page)));
      return {
        ...state,
        currentPage: clamped,
        laser: { ...state.laser, active: false, page: clamped, updatedAt: now },
        updatedAt: now,
      };
    }

    case 'SET_TOTAL_PAGES': {
      const total = Math.max(1, Math.floor(action.totalPages));
      return {
        ...state,
        totalPages: total,
        currentPage: Math.min(state.currentPage, total),
        updatedAt: now,
      };
    }

    case 'SET_FREE_BROWSE':
      return {
        ...state,
        allowFreeBrowse: action.allowFreeBrowse,
        updatedAt: now,
      };

    case 'SET_FOCUS_MODE':
      return {
        ...state,
        focusMode: action.focusMode,
        updatedAt: now,
      };

    case 'SET_ALLOW_DOWNLOAD':
      return {
        ...state,
        allowDownload: action.allowDownload,
        updatedAt: now,
      };

    case 'SET_LASER':
      return {
        ...state,
        laser: {
          ...action.laser,
          x: Math.max(0, Math.min(1, action.laser.x)),
          y: Math.max(0, Math.min(1, action.laser.y)),
          updatedAt: now,
        },
        updatedAt: now,
      };

    case 'ADD_STROKE': {
      const pageKey = String(action.stroke.page);
      const existing = state.annotations?.[pageKey] ?? [];
      const alreadyExists = existing.some((s) => s.id === action.stroke.id);
      if (alreadyExists) return state;
      return {
        ...state,
        annotations: {
          ...(state.annotations ?? {}),
          [pageKey]: [...existing, action.stroke],
        },
        updatedAt: now,
      };
    }

    case 'CLEAR_ANNOTATIONS': {
      const pageKey = String(action.page);
      const nextAnnotations = { ...(state.annotations ?? {}) };
      delete nextAnnotations[pageKey];
      return {
        ...state,
        annotations: nextAnnotations,
        updatedAt: now,
      };
    }

    case 'SET_SPEAKER_NOTE': {
      const pageKey = String(action.page);
      return {
        ...state,
        speakerNotes: {
          ...(state.speakerNotes ?? {}),
          [pageKey]: action.note,
        },
        updatedAt: now,
      };
    }

    case 'ADD_REACTION': {
      const nextEvent = {
        id: createId('rx'),
        type: action.reactionType,
        createdAt: now,
      };
      const trimmed = [...(state.recentReactions ?? []), nextEvent].slice(-30);
      return {
        ...state,
        recentReactions: trimmed,
        updatedAt: now,
      };
    }

    case 'SUBMIT_QUESTION': {
      const cleanText = action.text.trim().slice(0, 300);
      if (!cleanText) return state;
      const cleanAuthor = action.author.trim().slice(0, 30) || '匿名同學';
      const item = {
        id: createId('q'),
        text: cleanText,
        author: cleanAuthor,
        createdAt: now,
        answered: false,
      };
      return {
        ...state,
        questions: [item, ...(state.questions ?? [])],
        updatedAt: now,
      };
    }

    case 'PROJECT_QUESTION':
      return {
        ...state,
        projectedQuestionId: action.questionId,
        updatedAt: now,
      };

    case 'TOGGLE_QUESTION_ANSWERED':
      return {
        ...state,
        questions: (state.questions ?? []).map((q) =>
          q.id === action.questionId ? { ...q, answered: !q.answered } : q,
        ),
        updatedAt: now,
      };

    case 'START_POLL': {
      const options = action.pollType === 'yesno' ? ['是', '否'] : ['A', 'B', 'C', 'D'];
      const votes: Record<string, number> = {};
      for (const opt of options) {
        votes[opt] = 0;
      }
      return {
        ...state,
        poll: {
          id: createId('poll'),
          active: true,
          type: action.pollType,
          prompt:
            action.prompt?.trim() ||
            (action.pollType === 'yesno' ? '隨堂是非快答：您同意嗎？' : '隨堂快問快答：請選擇您的答案'),
          options,
          votes,
          voters: {},
          createdAt: now,
        },
        updatedAt: now,
      };
    }

    case 'VOTE_POLL': {
      if (!state.poll || !state.poll.active || state.poll.id !== action.pollId) {
        return state;
      }
      if (!state.poll.options.includes(action.option)) {
        return state;
      }
      const prevVote = state.poll.voters?.[action.voterId];
      if (prevVote === action.option) {
        return state;
      }
      const nextVotes = { ...state.poll.votes };
      if (prevVote && nextVotes[prevVote] !== undefined) {
        nextVotes[prevVote] = Math.max(0, nextVotes[prevVote] - 1);
      }
      nextVotes[action.option] = (nextVotes[action.option] ?? 0) + 1;
      return {
        ...state,
        poll: {
          ...state.poll,
          votes: nextVotes,
          voters: {
            ...(state.poll.voters ?? {}),
            [action.voterId]: action.option,
          },
        },
        updatedAt: now,
      };
    }

    case 'CLOSE_POLL':
      if (!state.poll) return state;
      return {
        ...state,
        poll: {
          ...state.poll,
          active: false,
          closedAt: now,
        },
        updatedAt: now,
      };

    case 'CLEAR_POLL':
      return {
        ...state,
        poll: null,
        updatedAt: now,
      };

    default:
      return state;
  }
}

export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'server';
  const key = 'synccast_edu_client_id';
  try {
    let id = window.sessionStorage.getItem(key);
    if (!id) {
      id = createId('client');
      window.sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return createId('client');
  }
}
