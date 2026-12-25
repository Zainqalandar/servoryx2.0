import { normalizedKey } from '../../shared/persistence/values';
import { exploreCityCenters } from './exploreCityCenters';

// A supported location directory, not a list of cities with current inventory.
// Keep keys and verified legacy spellings stable when extending the directory.
const regions = {
  Sindh: [
    'Karachi',
    'Hyderabad',
    'Sukkur',
    'Larkana',
    'Mirpur Khas',
    'Nawabshah',
    'Jacobabad',
    'Thatta',
    'Badin',
    'Dadu',
    'Khairpur',
    'Shikarpur',
  ],
  Punjab: [
    'Lahore',
    'Rawalpindi',
    'Faisalabad',
    'Multan',
    'Gujranwala',
    'Sialkot',
    'Bahawalpur',
    'Sargodha',
    'Sheikhupura',
    'Rahim Yar Khan',
    'Okara',
    'Sahiwal',
    'Gujrat',
    'Kasur',
    'Jhelum',
    'Chakwal',
    'Attock',
    'Jhang',
    'Dera Ghazi Khan',
    'Mianwali',
    'Hafizabad',
    'Pakpattan',
    'Muridke',
    'Layyah',
    'Vehari',
    'Lodhran',
    'Narowal',
    'Mandi Bahauddin',
    'Toba Tek Singh',
  ],
  'Islamabad Capital Territory': ['Islamabad'],
  'Khyber Pakhtunkhwa': [
    'Peshawar',
    'Mardan',
    'Abbottabad',
    'Mingora',
    'Kohat',
    'Bannu',
    'Dera Ismail Khan',
    'Haripur',
    'Mansehra',
    'Nowshera',
    'Swabi',
    'Chitral',
  ],
  Balochistan: [
    'Quetta',
    'Gwadar',
    'Turbat',
    'Khuzdar',
    'Chaman',
    'Sibi',
    'Zhob',
    'Loralai',
  ],
  'Azad Jammu and Kashmir': [
    'Muzaffarabad',
    'Mirpur',
    'Rawalakot',
    'Kotli',
    'Bagh',
  ],
  'Gilgit-Baltistan': ['Gilgit', 'Skardu', 'Chilas'],
};

const aliases: Readonly<Record<string, readonly string[]>> = {
  'mirpur khas': ['Mirpurkhas'],
  'rahim yar khan': ['Rahimyar Khan'],
  attock: ['Attock City'],
  jhang: ['Jhang Sadr'],
  sheikhupura: ['Shekhupura'],
  vehari: ['Vihari'],
};
const featured = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi'];
const cities = Object.entries(regions).flatMap(([region, names]) =>
  names.map((name) => {
    const canonical = normalizedKey(name);
    return {
      key: canonical.replaceAll(' ', '-'),
      name,
      region,
      branchKeys: [canonical, ...(aliases[canonical] ?? []).map(normalizedKey)],
    };
  }),
);

const cityByKey = new Map(cities.map((city) => [city.key, city]));

export function exploreCity(key: string) {
  return cityByKey.get(key);
}

export function resolveExploreCity(key: string) {
  return exploreCity(key) ?? cities.find(city =>
    city.branchKeys.some(alias => alias.replaceAll(' ', '-') === key),
  );
}

const nearbyCityKm = 120;
const earthRadiusKm = 6371;
const radians = (degrees: number) => degrees * (Math.PI / 180);

export function nearbyExploreCityKeys(cityKey: string) {
  const center = exploreCityCenters[cityKey];
  if (!center) return [];
  const [latitude, longitude] = center;
  return cities.flatMap(city => {
    const other = exploreCityCenters[city.key];
    if (!other || city.key === cityKey) return [];
    const [lat, lon] = other;
    const a =
      Math.sin(radians(lat - latitude) / 2) ** 2 +
      Math.cos(radians(latitude)) * Math.cos(radians(lat)) *
        Math.sin(radians(lon - longitude) / 2) ** 2;
    const distance = 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(a)));
    return distance <= nearbyCityKm ? city.branchKeys : [];
  });
}

export function findExploreCities(term: string) {
  const matching = term
    ? cities
        .filter((city) => city.branchKeys.some((key) => key.includes(term)))
        .sort((left, right) => {
          const rank = (keys: string[]) =>
            keys.includes(term)
              ? 0
              : keys.some((key) => key.startsWith(term))
              ? 1
              : 2;
          return (
            rank(left.branchKeys) - rank(right.branchKeys) ||
            left.name.localeCompare(right.name, 'en')
          );
        })
    : featured.map((name) => cityByKey.get(normalizedKey(name))!);
  return {
    items: matching.slice(0, 20).map(({ key, name, region }) => {
      const center = exploreCityCenters[key];
      return {
        key,
        name,
        region,
        center: center ? { latitude: center[0], longitude: center[1] } : null,
      };
    }),
    truncated: term ? matching.length > 20 : cities.length > matching.length,
  };
}
