export interface Person {
  name: string;
  summary: string;
  main: number;
  breakthrough: number;
  rank: number | null;
}
export interface Level {
  name: string;
  rank: number;
  position: number;
}
export interface Major {
  name: string;
  position: number;
}

export function makeChart(people: Person[], levels: Level[], majors: Major[]) {
  const groups = new Map<number | null, Person[]>();
  for (const p of people) {
    const group = groups.get(p.rank) ?? [];
    group.push(p);
    groups.set(p.rank, group);
  }
  const filled = levels.filter((l) => groups.has(l.rank));
  const highest = filled[0];
  const lowest = filled.at(-1);
  const path = majors.map(({ position, name }) => ({
    position,
    name: highest && position <= highest.position ? name : null,
  }));
  const steps = levels
    .filter((l) => highest && lowest && l.rank <= highest.rank && l.rank >= lowest.rank)
    .map((l) => ({ ...l, people: groups.get(l.rank) ?? [] }));
  return {
    path,
    current: highest?.position ?? null,
    steps,
    unknown: groups.get(null) ?? [],
    count: people.length,
  };
}
