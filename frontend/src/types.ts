export type ModuleCategory = 'all' | 'providers' | 'guards' | 'accounting' | 'operations';

export interface SimulationPreset {
  id: string;
  command: string;
  shortcut: string;
  provider: string;
  model: string;
  project: string;
  verdict: 'ALLOWED' | 'BLOCKED';
  httpStatus: number;
  reasonCode: string;
  evalLatencyMs: string;
  tokensIn: number;
  tokensOut: number;
  costUSD: string;
  summary: string;
  responsePreview: string;
}

export interface EcosystemModule {
  id: string;
  category: Exclude<ModuleCategory, 'all'>;
  title: string;
  badge: string;
  description: string;
  detailMono: string;
}

export interface TraceStep {
  stage: string;
  timing: string;
  detail: string;
  state: 'ok' | 'warn' | 'block';
}

export interface FirewallScenario {
  id: string;
  label: string;
  providerTag: string;
  verdictLabel: string;
  verdictType: 'allowed' | 'blocked' | 'warning';
  steps: TraceStep[];
  payloadTitle: string;
  payloadJSON: string;
}

export interface EngineerWorkflowCard {
  handle: string;
  role: string;
  projectHeader: string;
  capConfig: string;
  summary: string;
}

export interface SdkGuideTab {
  id: string;
  label: string;
  baseUrl: string;
  envSnippet: string;
  codeLang: string;
  codeSnippet: string;
  notes: string;
}

export interface CliCommandSpec {
  command: string;
  summary: string;
  sampleOutput: string;
}

export interface FooterColumn {
  heading: string;
  links: Array<{
    label: string;
    href: string;
    external?: boolean;
  }>;
}
