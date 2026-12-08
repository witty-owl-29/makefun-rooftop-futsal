// The Neon League: eight original rooftop clubs, ten named players each (seven starters,
// three substitutes), three formations. Ratings drive the simulation; kit colours and shirt
// numbers drive the renderer's readable kits.

const P = (name, number, role, pace, pass, shot, stamina, skin, hair) =>
  ({ name, number, role, pace, pass, shot, stamina, skin, hair });

export const TEAMS = [
  {
    id: 'NEON', name: 'Neon Athletic', short: 'NEON',
    kit: '#ff2e88', kitTrim: '#ffffff', shorts: '#10142e', numberInk: '#ffffff',
    formation: '2-3-1',
    players: [
      P('T. Voss', 1, 'GK', 55, 62, 20, 70, '#f2c9a0', '#241a12'),
      P('R. Ito', 2, 'DF', 72, 66, 38, 78, '#e8b98d', '#101010'),
      P('M. Kade', 4, 'DF', 68, 70, 44, 82, '#8a5a3b', '#0d0d0d'),
      P('S. Park', 7, 'MF', 80, 84, 66, 80, '#f2c9a0', '#1c1410'),
      P('L. Brandt', 8, 'MF', 74, 88, 72, 76, '#f7d7b5', '#5a3a1a'),
      P('D. Osei', 10, 'MF', 84, 82, 78, 74, '#6e4525', '#0a0a0a'),
      P('J. Marlowe', 9, 'FW', 88, 74, 90, 72, '#e8b98d', '#2a1c10'),
      P('K. Brandt', 12, 'DF', 70, 64, 40, 80, '#f7d7b5', '#3a2412'),
      P('A. Ruiz', 14, 'MF', 78, 80, 68, 77, '#c98d5f', '#140f0a'),
      P('N. Petrov', 17, 'FW', 82, 70, 84, 71, '#f2c9a0', '#191919'),
    ],
  },
  {
    id: 'FLOD', name: 'Floodlight FC', short: 'FLOD',
    kit: '#ffd60a', kitTrim: '#10142e', shorts: '#10142e', numberInk: '#10142e',
    formation: '3-2-1',
    players: [
      P('E. Brandt', 1, 'GK', 52, 60, 18, 72, '#f7d7b5', '#6b4a22'),
      P('H. Lind', 3, 'DF', 70, 64, 36, 84, '#f2c9a0', '#8a6a35'),
      P('O. Adeyemi', 5, 'DF', 76, 68, 42, 80, '#5e3a1f', '#0d0d0d'),
      P('C. Varga', 6, 'DF', 66, 72, 48, 79, '#e8b98d', '#241a12'),
      P('P. Novak', 8, 'MF', 74, 86, 70, 75, '#f7d7b5', '#3a2412'),
      P('I. Sorin', 11, 'MF', 82, 78, 74, 73, '#c98d5f', '#101010'),
      P('B. Kato', 9, 'FW', 86, 72, 88, 70, '#e8b98d', '#0f0f0f'),
      P('F. Mendes', 13, 'DF', 71, 66, 39, 81, '#a9713f', '#140f0a'),
      P('G. Holm', 15, 'MF', 75, 79, 65, 78, '#f2c9a0', '#54401e'),
      P('Y. Tanaka', 18, 'FW', 84, 69, 82, 72, '#f2c9a0', '#101010'),
    ],
  },
  {
    id: 'SKY', name: 'Skyline Rovers', short: 'SKY',
    kit: '#22c1f3', kitTrim: '#ffffff', shorts: '#0b2a4a', numberInk: '#ffffff',
    formation: '2-2-2',
    players: [
      P('A. Ferrer', 1, 'GK', 54, 64, 22, 71, '#c98d5f', '#1c1410'),
      P('J. Okafor', 2, 'DF', 78, 67, 41, 79, '#6e4525', '#0a0a0a'),
      P('T. Lindqvist', 4, 'DF', 67, 71, 45, 83, '#f7d7b5', '#7a5c2e'),
      P('R. Duarte', 7, 'MF', 81, 83, 69, 76, '#a9713f', '#140f0a'),
      P('M. Havel', 10, 'MF', 73, 87, 75, 74, '#f2c9a0', '#241a12'),
      P('K. Mensah', 9, 'FW', 89, 71, 87, 70, '#5e3a1f', '#0d0d0d'),
      P('S. Kral', 11, 'FW', 80, 68, 80, 73, '#e8b98d', '#3a2412'),
      P('D. Petrov', 12, 'DF', 69, 63, 37, 80, '#f7d7b5', '#191919'),
      P('L. Amari', 16, 'MF', 77, 81, 67, 77, '#8a5a3b', '#0f0f0f'),
      P('V. Rossi', 19, 'FW', 83, 70, 83, 71, '#f2c9a0', '#2a1c10'),
    ],
  },
  {
    id: 'VIO', name: 'Violet Union', short: 'VIO',
    kit: '#7b2ff7', kitTrim: '#ffd60a', shorts: '#1d0b38', numberInk: '#ffffff',
    formation: '2-3-1',
    players: [
      P('N. Iversen', 1, 'GK', 53, 61, 19, 73, '#f7d7b5', '#54401e'),
      P('B. Kamara', 3, 'DF', 75, 65, 40, 81, '#6e4525', '#0a0a0a'),
      P('E. Novak', 5, 'DF', 68, 69, 43, 80, '#f2c9a0', '#241a12'),
      P('F. Adeleke', 6, 'MF', 79, 82, 68, 78, '#5e3a1f', '#0d0d0d'),
      P('H. Park', 8, 'MF', 72, 85, 71, 76, '#f2c9a0', '#101010'),
      P('O. Lind', 10, 'MF', 83, 80, 77, 74, '#f7d7b5', '#8a6a35'),
      P('C. Marek', 9, 'FW', 87, 73, 89, 71, '#e8b98d', '#1c1410'),
      P('I. Petrov', 14, 'DF', 70, 64, 38, 82, '#f7d7b5', '#191919'),
      P('J. Santos', 15, 'MF', 76, 79, 66, 77, '#a9713f', '#140f0a'),
      P('R. Kato', 17, 'FW', 81, 69, 81, 72, '#e8b98d', '#0f0f0f'),
    ],
  },
  {
    id: 'MNT', name: 'Mint City', short: 'MINT',
    kit: '#2ee6a8', kitTrim: '#0b3d2e', shorts: '#0b3d2e', numberInk: '#0b3d2e',
    formation: '3-2-1',
    players: [
      P('P. Brandt', 1, 'GK', 51, 63, 21, 70, '#f2c9a0', '#3a2412'),
      P('S. Osei', 2, 'DF', 74, 66, 39, 82, '#6e4525', '#0a0a0a'),
      P('K. Varga', 4, 'DF', 67, 70, 46, 79, '#e8b98d', '#241a12'),
      P('D. Lind', 6, 'DF', 71, 68, 41, 81, '#f7d7b5', '#6b4a22'),
      P('A. Novak', 8, 'MF', 75, 84, 70, 75, '#f2c9a0', '#191919'),
      P('T. Adeyemi', 11, 'MF', 84, 77, 73, 73, '#5e3a1f', '#0d0d0d'),
      P('M. Sorin', 9, 'FW', 85, 72, 86, 70, '#c98d5f', '#101010'),
      P('E. Holm', 13, 'DF', 69, 62, 36, 80, '#f7d7b5', '#54401e'),
      P('B. Ruiz', 16, 'MF', 78, 80, 67, 76, '#a9713f', '#140f0a'),
      P('H. Tanaka', 18, 'FW', 82, 68, 80, 72, '#f2c9a0', '#101010'),
    ],
  },
  {
    id: 'CRM', name: 'Crimson Athletic', short: 'CRM',
    kit: '#e63946', kitTrim: '#ffffff', shorts: '#2b0a12', numberInk: '#ffffff',
    formation: '2-2-2',
    players: [
      P('G. Ferrer', 1, 'GK', 55, 59, 20, 72, '#c98d5f', '#1c1410'),
      P('O. Kamara', 3, 'DF', 77, 64, 40, 80, '#5e3a1f', '#0a0a0a'),
      P('V. Havel', 5, 'DF', 68, 71, 47, 78, '#f2c9a0', '#241a12'),
      P('J. Duarte', 7, 'MF', 82, 81, 68, 77, '#a9713f', '#140f0a'),
      P('N. Kral', 10, 'MF', 72, 86, 74, 75, '#e8b98d', '#3a2412'),
      P('F. Mensah', 9, 'FW', 90, 70, 88, 69, '#6e4525', '#0d0d0d'),
      P('R. Rossi', 11, 'FW', 79, 69, 79, 74, '#f2c9a0', '#2a1c10'),
      P('T. Petrov', 12, 'DF', 70, 63, 37, 81, '#f7d7b5', '#191919'),
      P('K. Amari', 15, 'MF', 76, 78, 65, 78, '#8a5a3b', '#0f0f0f'),
      P('S. Kato', 19, 'FW', 83, 71, 82, 71, '#e8b98d', '#101010'),
    ],
  },
  {
    id: 'GLD', name: 'Golden Hour', short: 'GLD',
    kit: '#f4a261', kitTrim: '#3d1d00', shorts: '#3d1d00', numberInk: '#3d1d00',
    formation: '2-3-1',
    players: [
      P('I. Iversen', 1, 'GK', 52, 62, 18, 71, '#f7d7b5', '#7a5c2e'),
      P('C. Okafor', 2, 'DF', 76, 65, 39, 81, '#6e4525', '#0a0a0a'),
      P('A. Lindqvist', 4, 'DF', 66, 72, 44, 82, '#f7d7b5', '#8a6a35'),
      P('M. Duarte', 6, 'MF', 80, 82, 67, 77, '#a9713f', '#140f0a'),
      P('E. Havel', 8, 'MF', 73, 87, 72, 75, '#f2c9a0', '#241a12'),
      P('B. Mensah', 10, 'MF', 85, 79, 76, 73, '#5e3a1f', '#0d0d0d'),
      P('J. Marek', 9, 'FW', 87, 72, 87, 70, '#e8b98d', '#1c1410'),
      P('H. Petrov', 14, 'DF', 69, 64, 38, 80, '#f7d7b5', '#191919'),
      P('O. Santos', 16, 'MF', 77, 80, 66, 76, '#a9713f', '#140f0a'),
      P('D. Tanaka', 17, 'FW', 82, 69, 81, 72, '#f2c9a0', '#101010'),
    ],
  },
  {
    id: 'WHT', name: 'Whiteout United', short: 'WHT',
    kit: '#f8f9fa', kitTrim: '#e63946', shorts: '#22223b', numberInk: '#22223b',
    formation: '3-2-1',
    players: [
      P('K. Brandt', 1, 'GK', 54, 60, 19, 73, '#f7d7b5', '#3a2412'),
      P('R. Lind', 3, 'DF', 71, 66, 37, 83, '#f2c9a0', '#6b4a22'),
      P('S. Adeyemi', 5, 'DF', 75, 67, 42, 79, '#5e3a1f', '#0d0d0d'),
      P('T. Varga', 6, 'DF', 67, 70, 45, 80, '#e8b98d', '#241a12'),
      P('A. Novak', 8, 'MF', 74, 85, 69, 76, '#f2c9a0', '#191919'),
      P('F. Sorin', 11, 'MF', 83, 78, 74, 74, '#c98d5f', '#101010'),
      P('E. Kato', 9, 'FW', 86, 71, 85, 71, '#e8b98d', '#0f0f0f'),
      P('M. Holm', 13, 'DF', 70, 63, 36, 81, '#f7d7b5', '#54401e'),
      P('J. Ruiz', 15, 'MF', 77, 79, 66, 77, '#a9713f', '#140f0a'),
      P('N. Tanaka', 18, 'FW', 81, 68, 79, 72, '#f2c9a0', '#101010'),
    ],
  },
];

// Formation slots in pitch fractions (x: 0 own goal → 1 attack, y: 0 top → 1 bottom).
// Slot order matches the starter list order in each squad: GK, DF..., MF..., FW...
export const FORMATIONS = {
  '2-3-1': [
    [0.04, 0.50],
    [0.20, 0.28], [0.20, 0.72],
    [0.42, 0.18], [0.46, 0.50], [0.42, 0.82],
    [0.70, 0.50],
  ],
  '3-2-1': [
    [0.04, 0.50],
    [0.20, 0.20], [0.17, 0.50], [0.20, 0.80],
    [0.45, 0.32], [0.45, 0.68],
    [0.70, 0.50],
  ],
  '2-2-2': [
    [0.04, 0.50],
    [0.20, 0.30], [0.20, 0.70],
    [0.44, 0.32], [0.44, 0.68],
    [0.68, 0.34], [0.68, 0.66],
  ],
};

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) ?? TEAMS[0];
}

export function teamRatings(team) {
  const starters = team.players.slice(0, 7);
  const avg = (key) => Math.round(starters.reduce((s, p) => s + p[key], 0) / starters.length);
  return { pace: avg('pace'), pass: avg('pass'), shot: avg('shot'), stamina: avg('stamina') };
}
