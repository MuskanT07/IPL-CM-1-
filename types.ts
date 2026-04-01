export type AudienceSegment = 'Generic' | 'GenZFemale';

export interface Insight {
  id: string;
  url: string;
  title: string;
  snippet: string;
  verificationReason: string;
  velocity: string; // e.g., "25K Views/Hour" or "30K engagements/hour"
  safetyScore: number; // 0-100
  segment: AudienceSegment;
  suaveResponse: string;
  generatedAt: string;
  commented: boolean;
  velocityStatus: 'High-Velocity' | 'Stable' | 'Past-Prime';
}

export interface SearchResult {
  url: string;
  snippet: string;
  title: string;
}
