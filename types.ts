export interface ComponentNode {
  id: string;
  name: string;
  type: string;
  description: string;
  visualContext: string;
  boundingBox?: number[]; // [ymin, xmin, ymax, xmax] normalized to 0-1000
  children?: ComponentNode[];
}

export interface AnalysisResult {
  root: ComponentNode;
  summary: string;
}

export enum AppStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  GENERATING = 'GENERATING',
  REFINING = 'REFINING',
  ERROR = 'ERROR',
}

export interface LogMessage {
  id: string;
  timestamp: Date;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}
