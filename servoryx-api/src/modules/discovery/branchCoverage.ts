import { normalizedKey } from '../../shared/persistence/values';
import { pakistanCoverageAreas } from './pakistanCoverageAreas';

const resultLimit = 30;

// Common postal locality names from https://download.geonames.org/export/zip/PK.zip.
const postalAreaNames: Readonly<Record<string, readonly string[]>> = {
  karachi: ['Clifton', 'Gulshan-e-Iqbal', 'Gulistan-e-Johar', 'Nazimabad', 'Lyari', 'Baldia Town'],
  lahore: ['Bahria Town', 'Allama Iqbal Town', 'Gulberg Colony', 'Johar Town', 'Model Town'],
  islamabad: [
    'F-7 Markaz', 'F-8 Markaz', 'G-8 Markaz', 'G-9 Markaz',
    'G-10 Markaz', 'G-15 Sector', 'I-8/4', 'I-10 Markaz',
  ],
  rawalpindi: ['Bahria Town (Phase 1, 2, 3, 4)', 'Satellite Town', 'Westridge'],
};

export function findCoverageAreas(city: { key: string; name: string }, term: string) {
  const labels = [
    city.name,
    ...(postalAreaNames[city.key] ?? []),
    ...(pakistanCoverageAreas[city.key] ?? []),
  ];
  const matchingNames = new Map<string, string>();
  for (const name of labels) {
    const key = normalizedKey(name);
    if (key.includes(term) && !matchingNames.has(key)) matchingNames.set(key, name);
  }
  const matches = Array.from(matchingNames, ([key, name]) => ({ key, name }));
  if (term) {
    const rank = (key: string) => key === term ? 0 : key.startsWith(term) ? 1 : 2;
    matches.sort((a, b) => rank(a.key) - rank(b.key) || a.name.localeCompare(b.name, 'en'));
  }
  return { items: matches.slice(0, resultLimit), truncated: matches.length > resultLimit };
}
