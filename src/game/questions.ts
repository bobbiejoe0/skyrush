// Original lightning-round questions about general esports and competitive gaming vocabulary.
// Written for this project; no game titles, team names or trademarks are referenced.
// `a` is the index of the correct option. Options are shuffled at runtime.

export interface Question {
  q: string;
  o: [string, string, string, string];
  a: 0 | 1 | 2 | 3;
}

export const QUESTIONS: Question[] = [
  { q: 'What does "GG" stand for?', o: ['Good game', 'Go group', 'Great gear', 'Get going'], a: 0 },
  { q: 'An "IGL" on a tactical team is the...', o: ['In-game leader', 'Item gold limit', 'Inner guard lane', 'Instant gun lock'], a: 0 },
  { q: 'What does "AFK" mean?', o: ['Away from keyboard', 'Aim for kills', 'All forces keep', 'Attack from keep'], a: 0 },
  { q: '"Ping" measures your...', o: ['Network latency', 'Frame rate', 'Mouse speed', 'Screen size'], a: 0 },
  { q: 'In game performance, FPS means...', o: ['Frames per second', 'First player shot', 'Fast pick system', 'Full power save'], a: 0 },
  { q: 'A "clutch" is winning a round...', o: ['While outnumbered', 'Without buying', 'In overtime only', 'With a pistol'], a: 0 },
  { q: 'An "ace" means one player...', o: ['Eliminates all 5 opponents', 'Plants the objective', 'Wins the coin toss', 'Gets the first kill'], a: 0 },
  { q: 'The "meta" is...', o: ['The strongest strategies right now', 'A tournament rule', 'A type of map', 'The final round'], a: 0 },
  { q: 'A best-of-three series is won with...', o: ['2 wins', '3 wins', '1 win', '4 wins'], a: 0 },
  { q: 'MOBA stands for multiplayer online...', o: ['Battle arena', 'Base attack', 'Board adventure', 'Bot arena'], a: 0 },
  { q: 'At most, how many games are in a best-of-five?', o: ['5', '3', '4', '6'], a: 0 },
  { q: 'A "caster" at an esports event...', o: ['Commentates the match', 'Repairs PCs', 'Sells tickets', 'Referees fouls'], a: 0 },
  { q: 'A game "patch" usually...', o: ['Updates balance and fixes bugs', 'Adds a team logo', 'Resets your rank', 'Ends the season'], a: 0 },
  { q: 'Mouse "DPI" stands for dots per...', o: ['Inch', 'Impact', 'Interval', 'Input'], a: 0 },
  { q: 'A 144 Hz monitor refreshes...', o: ['144 times per second', '144 times per minute', 'Every 144 ms', '144 pixels per inch'], a: 0 },
  { q: 'In double elimination, a team is out after...', o: ['Two series losses', 'One loss', 'Three losses', 'A draw'], a: 0 },
  { q: 'An "eco round" is when a team...', o: ['Saves money and buys little', 'Buys everything', 'Forfeits', 'Swaps sides'], a: 0 },
  { q: 'A "scrim" is a...', o: ['Practice match vs another team', 'Ranked solo game', 'Pro final', 'Charity stream'], a: 0 },
  { q: 'VOD stands for video on...', o: ['Demand', 'Display', 'Delay', 'Disk'], a: 0 },
  { q: 'Teams do "VOD review" to...', o: ['Study recorded matches', 'Edit highlight reels', 'Vote on MVP', 'Pick jerseys'], a: 0 },
  { q: 'The "entry" player usually...', o: ['Goes in first to open the fight', 'Stays at spawn', 'Only heals', 'Calls timeouts'], a: 0 },
  { q: 'To "peek" is to...', o: ['Step out to check an angle', 'Pause the game', 'Swap weapons', 'Mute voice chat'], a: 0 },
  { q: 'A "lurker" usually plays...', o: ['Alone, to flank the enemy', 'In the middle of the team', 'As the coach', 'Only on defence'], a: 0 },
  { q: '"Tilt" describes a player who is...', o: ['Frustrated and playing worse', 'Leaning a monitor', 'On a win streak', 'Swapping roles'], a: 0 },
  { q: 'To "snowball" a game is to...', o: ['Grow an early lead', 'Throw a lead', 'Play on a winter map', 'Surrender early'], a: 0 },
  { q: 'A "gank" is a...', o: ['Surprise attack from a roaming player', 'Team huddle', 'Cosmetic item', 'Draft penalty'], a: 0 },
  { q: '"Overtime" happens when...', o: ['Scores are tied after regulation', 'A player disconnects', 'The stream lags', 'Both teams forfeit'], a: 0 },
  { q: 'A tournament "seed" decides...', o: ['Bracket placement', 'Prize money', 'Jersey colour', 'Map choice'], a: 0 },
  { q: 'In a Swiss stage, teams face opponents with...', o: ['Similar records', 'The same region', 'Random ranks', 'Lower seeds only'], a: 0 },
  { q: 'Good "crosshair placement" means aiming at...', o: ['Head height where enemies appear', 'The floor', 'The sky', 'Your teammates'], a: 0 },
  { q: 'A "flick" is a...', o: ['Fast snap of aim to a target', 'Slow camera pan', 'Reload cancel', 'Map vote'], a: 0 },
  { q: 'A "trade" kill is when a teammate...', o: ['Instantly avenges a fallen ally', 'Swaps weapons', 'Buys for you', 'Leaves the match'], a: 0 },
  { q: 'A "rotation" is a team...', o: ['Moving to another objective', 'Swapping players', 'Spinning the camera', 'Changing coaches'], a: 0 },
  { q: 'A smoke grenade is mainly used to...', o: ['Block vision', 'Heal teammates', 'Deal big damage', 'Reveal enemies'], a: 0 },
  { q: 'A flash grenade...', o: ['Briefly blinds opponents', 'Repairs armour', 'Builds a wall', 'Gives money'], a: 0 },
  { q: 'To "respawn" is to...', o: ['Come back after being eliminated', 'Restart the PC', 'Pick a new map', 'Join a new team'], a: 0 },
  { q: 'A "hitbox" is the area where...', o: ['A hit registers', 'Players spawn', 'Items are stored', 'Chat appears'], a: 0 },
  { q: 'Server "tick rate" is how often the server...', o: ['Updates the game state', 'Restarts', 'Changes maps', 'Saves replays'], a: 0 },
  { q: 'A team "roster" is its...', o: ['List of players', 'Practice schedule', 'Sponsor list', 'Map pool'], a: 0 },
  { q: 'The "map pool" is...', o: ['The set of maps in competition', 'A water level', 'A prize fund', 'A fan vote'], a: 0 },
  { q: 'A "smurf" is a skilled player on a...', o: ['New low-rank account', 'Pro contract', 'Coaching staff', 'Broadcast desk'], a: 0 },
  { q: 'During a draft, a "ban" does what?', o: ['Removes a pick for both teams', 'Kicks a player', 'Ends the match', 'Doubles points'], a: 0 },
  { q: 'An "observer" at an esports event controls...', o: ['The broadcast camera', 'Player salaries', 'Stage lighting only', 'Ticket scanners'], a: 0 },
  { q: 'Lower "input lag" means controls feel...', o: ['More responsive', 'Heavier', 'Louder', 'Brighter'], a: 0 },
  { q: 'The "grand final" decides...', o: ['The champion', 'The first seed', 'The group stage', 'The MVP vote'], a: 0 },
  { q: 'A "sub" on a team is a...', o: ['Substitute player', 'Subscriber', 'Submarine map', 'Sub-machine gun only'], a: 0 },
  { q: '"Utility" in tactical shooters means...', o: ['Grenades and abilities', 'Spare keyboards', 'Server racks', 'Team snacks'], a: 0 },
  { q: 'A "pistol round" is usually...', o: ['The first round of a half', 'The last round', 'A bonus mini game', 'A practice round'], a: 0 },
  { q: 'A "pocket pick" is a character...', o: ['A player is known for', 'Nobody can pick', 'Only coaches pick', 'Picked at random'], a: 0 },
  { q: 'An "MVP" is the...', o: ['Most valuable player', 'Main venue planner', 'Max volume preset', 'Map vote pick'], a: 0 },
];
