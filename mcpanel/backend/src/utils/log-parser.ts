export type LogEventType =
  | 'server_started'
  | 'server_stopping'
  | 'player_join'
  | 'player_leave'
  | 'tps_warning'
  | 'unknown';

export interface LogEvent {
  type: LogEventType;
  data?: string;
  raw: string;
}

const PATTERNS: Array<{ regex: RegExp; type: LogEventType; group?: number }> = [
  { regex: /Done \(\d+[\.,]\d+s\)!/, type: 'server_started' },
  { regex: /Stopping server/, type: 'server_stopping' },
  { regex: /(\S+) joined the game/, type: 'player_join', group: 1 },
  { regex: /(\S+) left the game/, type: 'player_leave', group: 1 },
  { regex: /Can't keep up!/, type: 'tps_warning' },
];

export function parseLogLine(line: string): LogEvent {
  for (const { regex, type, group } of PATTERNS) {
    const match = line.match(regex);
    if (match) {
      return {
        type,
        data: group !== undefined ? match[group] : undefined,
        raw: line,
      };
    }
  }

  return { type: 'unknown', raw: line };
}
