// teams.js — the eight fictional rooftop clubs of the Neon League.
// Each squad lists ten players: seven starters (GK, defenders, midfielders,
// forwards) and three substitutes. Player rows are [name, number, position,
// rating]. Team ratings ATT/DEF/SPD/STA drive the AI and the simulated
// tournament results; kit colours keep the two sides readable at a glance.

var FORMATIONS = {
  '2-3-1': {
    label: '2-3-1 Balanced',
    slots: [
      { pos: 'GK', x: -0.94, y: 0.00 },
      { pos: 'DF', x: -0.62, y: -0.42 },
      { pos: 'DF', x: -0.62, y: 0.42 },
      { pos: 'MF', x: -0.20, y: -0.55 },
      { pos: 'MF', x: -0.28, y: 0.00 },
      { pos: 'MF', x: -0.20, y: 0.55 },
      { pos: 'FW', x: 0.28, y: 0.05 },
    ],
  },
  '3-2-1': {
    label: '3-2-1 Fortress',
    slots: [
      { pos: 'GK', x: -0.94, y: 0.00 },
      { pos: 'DF', x: -0.66, y: -0.55 },
      { pos: 'DF', x: -0.70, y: 0.00 },
      { pos: 'DF', x: -0.66, y: 0.55 },
      { pos: 'MF', x: -0.22, y: -0.30 },
      { pos: 'MF', x: -0.22, y: 0.30 },
      { pos: 'FW', x: 0.26, y: 0.00 },
    ],
  },
  '2-2-2': {
    label: '2-2-2 All-Out',
    slots: [
      { pos: 'GK', x: -0.94, y: 0.00 },
      { pos: 'DF', x: -0.62, y: -0.38 },
      { pos: 'DF', x: -0.62, y: 0.38 },
      { pos: 'MF', x: -0.18, y: -0.42 },
      { pos: 'MF', x: -0.18, y: 0.42 },
      { pos: 'FW', x: 0.24, y: -0.30 },
      { pos: 'FW', x: 0.24, y: 0.30 },
    ],
  },
};

var TEAMS = [
  {
    abbr: 'NCA', name: 'Neon Cats', kit: '#19d3e6', trim: '#0b2a4a', shorts: '#0b2a4a',
    att: 84, def: 78, spd: 88, sta: 82, formation: '2-3-1',
    players: [
      ['Milo Vane', 1, 'GK', 82], ['Rex Aldo', 4, 'DF', 79], ['Tomas Rhee', 5, 'DF', 77],
      ['Jun Park', 8, 'MF', 85], ['Leo Marsh', 10, 'MF', 88], ['Ivo Kade', 7, 'MF', 83],
      ['Nico Fenn', 9, 'FW', 89], ['Sam Orr', 12, 'DF', 74], ['Pavel Lind', 14, 'MF', 76],
      ['Dario Vox', 11, 'FW', 80],
    ],
  },
  {
    abbr: 'SKY', name: 'Skyline Rovers', kit: '#e63fa8', trim: '#1c0f24', shorts: '#1c0f24',
    att: 82, def: 80, spd: 84, sta: 79, formation: '3-2-1',
    players: [
      ['Hugo Stern', 1, 'GK', 84], ['Marco Dain', 3, 'DF', 81], ['Felix Roth', 4, 'DF', 80],
      ['Anders Vik', 5, 'DF', 78], ['Rui Costa', 8, 'MF', 82], ['Ben Okafor', 6, 'MF', 79],
      ['Silas Greer', 9, 'FW', 85], ['Owen Hart', 13, 'DF', 73], ['Kai Lindqvist', 15, 'MF', 75],
      ['Rene Duarte', 11, 'FW', 79],
    ],
  },
  {
    abbr: 'VOL', name: 'Voltage FC', kit: '#ffd21f', trim: '#3b1d6e', shorts: '#3b1d6e',
    att: 87, def: 74, spd: 90, sta: 76, formation: '2-2-2',
    players: [
      ['Igor Petrov', 1, 'GK', 78], ['Zane Cole', 2, 'DF', 75], ['Dario Menz', 5, 'DF', 74],
      ['Theo Brandt', 7, 'MF', 84], ['Yuri Sokol', 8, 'MF', 82], ['Arlo Finch', 9, 'FW', 88],
      ['Max Renn', 11, 'FW', 86], ['Oleg Tarn', 12, 'DF', 71], ['Finn Adler', 14, 'MF', 74],
      ['Cole Vinter', 17, 'FW', 78],
    ],
  },
  {
    abbr: 'MID', name: 'Midnight Owls', kit: '#8a6cff', trim: '#d8d8e8', shorts: '#241a4d',
    att: 79, def: 83, spd: 77, sta: 85, formation: '3-2-1',
    players: [
      ['Noah Brandt', 1, 'GK', 86], ['Elif Sarac', 3, 'DF', 82], ['Petr Novak', 4, 'DF', 83],
      ['Hana Yoshida', 5, 'DF', 80], ['Luca Bianchi', 6, 'MF', 80], ['Marta Vidal', 8, 'MF', 83],
      ['Oskar Lind', 9, 'FW', 81], ['Iris Feld', 13, 'DF', 74], ['Ren Takahashi', 15, 'MF', 75],
      ['Vera Nilsen', 11, 'FW', 77],
    ],
  },
  {
    abbr: 'HBR', name: 'Harbor Lights', kit: '#2fe6b0', trim: '#f2f7f5', shorts: '#0d3b34',
    att: 80, def: 79, spd: 82, sta: 84, formation: '2-3-1',
    players: [
      ['Jonas Beck', 1, 'GK', 80], ['Ali Haddad', 4, 'DF', 78], ['Tomasz Kral', 5, 'DF', 77],
      ['Nils Eriksen', 8, 'MF', 81], ['Marco Silva', 10, 'MF', 84], ['Jan Kovar', 7, 'MF', 79],
      ['Piotr Ziel', 9, 'FW', 83], ['Emil Strand', 12, 'DF', 72], ['Ramon Ortiz', 14, 'MF', 74],
      ['Lars Holm', 11, 'FW', 76],
    ],
  },
  {
    abbr: 'CRN', name: 'Crane City', kit: '#ff8c2e', trim: '#2b2b30', shorts: '#2b2b30',
    att: 83, def: 76, spd: 81, sta: 80, formation: '2-2-2',
    players: [
      ['Viktor Hasek', 1, 'GK', 79], ['Bruno Almeida', 3, 'DF', 76], ['Stefan Wolf', 5, 'DF', 75],
      ['Adam Kowalski', 8, 'MF', 82], ['Rene Faber', 7, 'MF', 80], ['Tomas Dvorak', 9, 'FW', 85],
      ['Ilya Sorin', 11, 'FW', 82], ['Marek Ziel', 13, 'DF', 70], ['Otto Lindner', 15, 'MF', 73],
      ['Jan Novak', 17, 'FW', 75],
    ],
  },
  {
    abbr: 'PLM', name: 'Palm District', kit: '#57d93d', trim: '#f5d13d', shorts: '#123d16',
    att: 81, def: 77, spd: 86, sta: 81, formation: '2-3-1',
    players: [
      ['Rafael Costa', 1, 'GK', 77], ['Diego Fuentes', 4, 'DF', 76], ['Andre Silva', 5, 'DF', 78],
      ['Lucas Prado', 8, 'MF', 83], ['Thiago Melo', 10, 'MF', 85], ['Gabriel Reis', 7, 'MF', 81],
      ['Enzo Barreto', 9, 'FW', 84], ['Caio Mendes', 12, 'DF', 71], ['Felipe Rocha', 14, 'MF', 74],
      ['Igor Almeida', 11, 'FW', 78],
    ],
  },
  {
    abbr: 'RDR', name: 'Radar Kings', kit: '#e64545', trim: '#f7ecd2', shorts: '#4d1414',
    att: 85, def: 81, spd: 83, sta: 78, formation: '3-2-1',
    players: [
      ['Andrei Volkov', 1, 'GK', 85], ['Sergei Orlov', 3, 'DF', 82], ['Dmitri Kozlov', 4, 'DF', 80],
      ['Nikolai Barin', 5, 'DF', 79], ['Ivan Petrov', 8, 'MF', 84], ['Oleg Smirnov', 6, 'MF', 80],
      ['Roman Zaitsev', 9, 'FW', 87], ['Pavel Moroz', 13, 'DF', 73], ['Yuri Antonov', 15, 'MF', 75],
      ['Boris Levin', 11, 'FW', 79],
    ],
  },
];

// teamPower folds the four ratings into one strength number used by the
// simulated bracket matches and the difficulty ladder.
function teamPower(team) {
  return team.att * 0.34 + team.def * 0.30 + team.spd * 0.18 + team.sta * 0.18;
}
