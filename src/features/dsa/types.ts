export interface RevisionRecord {
  completedAt: string;
  intervalDays: number;
  dueDate: string;
}

export interface DSAProblem {
  id: string;
  title: string;
  leetcodeUrl?: string;
  slug?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  tags: string[];
  savedAt: string;
  solvedAt: string;
  revisionIntervals: number[];
  currentRevisionIndex: number;
  nextReviewDate?: string;
  revisionHistory: RevisionRecord[];
  status: 'active' | 'completed';
}

export interface DSAData {
  version: number;
  problems: DSAProblem[];
  settings: { notificationsEnabled: boolean };
}

export interface ProblemDraft {
  id?: string;
  title: string;
  leetcodeUrl?: string;
  difficulty?: DSAProblem['difficulty'];
  tags: string[];
  revisionIntervals: number[];
}
