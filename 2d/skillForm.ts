import teams from '../../leagueTeams.json';
import { heroNumbers } from './cast';

type Tier = 0 | 1 | 2;
type Form = Readonly<{ handle: Tier; shot: Tier; stiff: boolean }>;
const standard: Form = { handle: 1, shot: 1, stiff: false };

// Resolve once by jersey so swapped lineups, Live and aliases such as
// Jade (nour_el_sayed) all use the same base ratings.
const forms = new Map<string, Form>();
const ratings = new Map(teams.flatMap(team => team.players.map(p => [p.number, p.ratings] as const)));
for (const [id, number] of heroNumbers) {
  const r = ratings.get(number);
  if (r) forms.set(id, {
    handle: r.Handle < 55 ? 0 : r.Handle >= 80 ? 2 : 1,
    shot: r.Range < 50 ? 0 : r.Range >= 80 ? 2 : 1,
    stiff: r.Pace < 55,
  });
}

export function skillForm(p: { id: string }): Form {
  return forms.get(p.id) ?? standard;
}
