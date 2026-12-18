type Branch = readonly [
  city: string,
  area: string,
  latitude: number,
  longitude: number,
  featuredPricePkr: number,
];

type Service = readonly [
  name: string,
  description: string,
  basePricePkr: number,
  legacyPhoto?: 'pipe' | 'tank' | 'toilet' | 'drain' | 'tap' | 'panel' | 'lighting',
];

type Business = {
  type: 'PLUMBING' | 'ELECTRICAL';
  name: string;
  branches: readonly Branch[];
  services: readonly Service[];
};

export type MarketplaceCompany = {
  key: string;
  name: string;
  ownerName: string;
  office: string;
  employeeCount: number;
  description: string;
  businesses: readonly Business[];
};

export const marketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'cedar',
    name: 'Demo Cedar Home Works',
    ownerName: 'Demo Cedar Owner',
    office: 'North Nazimabad, Karachi',
    employeeCount: 18,
    description: 'Cedar handles plumbing repairs for homes and small shops, plus electrical inspections and lighting work. Choose a branch for local availability and pricing.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Cedar residential plumbing',
        branches: [
          ['Karachi', 'North Nazimabad', 24.932, 67.042, 1400],
          ['Hyderabad', 'Qasimabad', 25.390, 68.337, 1250],
        ],
        services: [
          ['Bathroom supply leak check', 'Trace visible leaks at basin and toilet supply connections.', 1500, 'pipe'],
          ['Kitchen sink trap replacement', 'Inspect the trap and replace a compatible fitting when needed.', 1600, 'drain'],
          ['Washbasin tap fitting', 'Fit a compatible tap and check the supply connections.', 1400, 'tap'],
          ['Overhead tank overflow diagnosis', 'Inspect the inlet and float valve for the source of overflow.', 1750, 'tank'],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Cedar electrical and lighting',
        branches: [
          ['Karachi', 'DHA Phase 6', 24.801, 67.063, 1750],
          ['Islamabad', 'G-11', 33.667, 72.999, 1300],
        ],
        services: [
          ['Apartment load assessment', 'Review the distribution board and discuss the load on existing circuits.', 2500, 'panel'],
          ['Breaker trip diagnosis', 'Identify the likely cause of recurring breaker trips and explain the repair options.', 2000, 'panel'],
          ['LED panel fitting', 'Fit a compatible LED panel to an existing lighting point.', 1500, 'lighting'],
          ['Porch light replacement', 'Replace an accessible porch light and check its operation.', 1550, 'lighting'],
        ],
      },
    ],
  },
  {
    key: 'axis',
    name: 'Demo Axis Utility Works',
    ownerName: 'Demo Axis Owner',
    office: 'Model Town, Lahore',
    employeeCount: 22,
    description: 'Axis supports small offices, shops and apartments with water fitting repairs, drainage checks, lighting and electrical fault diagnosis.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Axis fixtures and drains',
        branches: [
          ['Lahore', 'Model Town', 31.482, 74.327, 1200],
          ['Multan', 'Gulgasht', 30.223, 71.470, 1500],
        ],
        services: [
          ['Office pantry drain clearing', 'Clear a local pantry sink obstruction and test drainage.', 1550, 'drain'],
          ['Toilet cistern refill repair', 'Assess slow or noisy cistern refilling and replace compatible parts as agreed.', 1400, 'toilet'],
          ['Angle valve replacement', 'Replace a worn fixture isolation valve and check for leaks.', 1750, 'tap'],
          ['Exposed pipe coupling repair', 'Inspect a leaking accessible coupling and discuss repair options.', 2100, 'pipe'],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Axis commercial electrical care',
        branches: [
          ['Lahore', 'DHA Phase 5', 31.463, 74.416, 2250],
          ['Faisalabad', 'Madina Town', 31.425, 73.115, 1400],
        ],
        services: [
          ['Shop socket fault check', 'Test an affected shop socket and identify whether the issue is local to the outlet.', 1600, 'panel'],
          ['Small office panel inspection', 'Review accessible distribution hardware and note issues for follow-up.', 2500, 'panel'],
          ['Track light fitting', 'Fit compatible lighting heads to an existing track.', 1650, 'lighting'],
          ['Emergency light inspection', 'Check the condition and operation of existing emergency lights.', 1750, 'lighting'],
        ],
      },
    ],
  },
  {
    key: 'ridge',
    name: 'Demo Ridge Property Care',
    ownerName: 'Demo Ridge Owner',
    office: 'Bahria Town Phase 4, Rawalpindi',
    employeeCount: 16,
    description: 'Ridge focuses on household water pressure, leaks and fixtures, along with electrical checks for homes and rental units.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Ridge water systems',
        branches: [
          ['Rawalpindi', 'Bahria Town Phase 4', 33.556, 73.123, 1900],
          ['Peshawar', 'University Town', 34.006, 71.513, 1350],
        ],
        services: [
          ['Shower pressure diagnosis', 'Compare flow at accessible shower and nearby outlets to locate the likely restriction.', 1650, 'tap'],
          ['Roof tank float assembly replacement', 'Inspect the float assembly and fit a compatible replacement as agreed.', 2200, 'tank'],
          ['Gurgling floor drain check', 'Inspect the accessible floor drain and explain possible vent or blockage issues.', 1500, 'drain'],
          ['Outdoor pipe leak isolation', 'Identify an accessible outdoor leak and locate the related shut-off point.', 1700, 'pipe'],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Ridge home electrical checks',
        branches: [
          ['Islamabad', 'I-8', 33.667, 73.073, 2100],
          ['Abbottabad', 'Jinnahabad', 34.193, 73.239, 1500],
        ],
        services: [
          ['Rental unit electrical walkthrough', 'Review accessible outlets, lighting and distribution equipment before handover.', 2550, 'panel'],
          ['Earth leakage fault check', 'Investigate recurring leakage protection trips and report findings.', 2400, 'panel'],
          ['Stairwell light replacement', 'Replace a compatible light on an existing stairwell connection.', 1650, 'lighting'],
          ['Dimmer compatibility check', 'Check the pairing of an existing dimmer with its connected lamps.', 1300, 'lighting'],
        ],
      },
    ],
  },
  {
    key: 'nova',
    name: 'Demo Nova Building Services',
    ownerName: 'Demo Nova Owner',
    office: 'Jinnah Town, Quetta',
    employeeCount: 19,
    description: 'Nova helps clinics, shops and residential buildings with routine plumbing fixtures, local drain problems, distribution checks and indoor lighting.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Nova building plumbing',
        branches: [
          ['Quetta', 'Jinnah Town', 30.219, 67.012, 1500],
          ['Sukkur', 'Barrage Colony', 27.680, 68.858, 1800],
        ],
        services: [
          ['Clinic washroom leak inspection', 'Check accessible sanitary connections and document visible leaks.', 2000, 'pipe'],
          ['Running toilet seal repair', 'Inspect a running cistern and replace compatible seals when needed.', 1750, 'toilet'],
          ['Utility sink drain flushing', 'Clear an accessible drain obstruction and check flow after work.', 1950, 'drain'],
          ['Washroom mixer cartridge replacement', 'Inspect a dripping mixer and fit an agreed compatible cartridge.', 1850, 'tap'],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Nova lighting and distribution',
        branches: [
          ['Quetta', 'Satellite Town', 30.173, 67.022, 1800],
          ['Multan', 'Cantt', 30.186, 71.425, 1450],
        ],
        services: [
          ['Common-area circuit review', 'Review existing circuits serving shared corridors and stairs.', 2400, 'panel'],
          ['Distribution board labeling', 'Identify accessible circuits and label the confirmed connections.', 2100, 'panel'],
          ['Reception pendant light fitting', 'Install a compatible pendant on a suitable existing mounting point.', 1700, 'lighting'],
          ['Storeroom light fault diagnosis', 'Check existing fixtures and connections to determine why a light fails.', 1450, 'lighting'],
        ],
      },
    ],
  },
  {
    key: 'bluewell',
    name: 'Demo Bluewell Plumbing',
    ownerName: 'Demo Bluewell Owner',
    office: 'PECHS, Karachi',
    employeeCount: 14,
    description: 'Bluewell specializes in residential leaks, slow drains, toilet fittings and overhead tank inlet problems across its Sindh branches.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Bluewell home plumbing',
        branches: [
          ['Karachi', 'PECHS', 24.863, 67.070, 1250],
          ['Hyderabad', 'Latifabad Unit 7', 25.363, 68.355, 1500],
          ['Mirpur Khas', 'Satellite Town', 25.529, 69.011, 1650],
        ],
        services: [
          ['Under-sink leak tracing', 'Inspect the visible sink waste and water supply connections.', 1500, 'pipe'],
          ['Bathroom basin drain clearing', 'Clear a sink obstruction at the trap or accessible waste fitting.', 1450, 'drain'],
          ['Dual-flush button replacement', 'Fit a compatible dual-flush button and test the cistern.', 1700, 'toilet'],
          ['Water tank inlet fault check', 'Inspect the inlet assembly for poor supply or continuous filling.', 1900, 'tank'],
        ],
      },
    ],
  },
  {
    key: 'flowline',
    name: 'Demo Flowline Plumbing',
    ownerName: 'Demo Flowline Owner',
    office: 'Wapda Town, Lahore',
    employeeCount: 11,
    description: 'Flowline takes plumbing inquiries for blocked kitchen waste, exposed supply repairs, water tank fittings and bathroom fixtures in Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Flowline drain and fixture care',
        branches: [
          ['Lahore', 'Wapda Town', 31.427, 74.270, 1750],
          ['Gujranwala', 'Satellite Town', 32.162, 74.178, 1500],
          ['Sialkot', 'Cantt', 32.501, 74.549, 1750],
        ],
        services: [
          ['Kitchen waste line inspection', 'Check the sink waste and accessible sections of the connecting line.', 1650, 'drain'],
          ['Exposed supply elbow replacement', 'Replace an accessible worn elbow fitting after identifying the leak.', 2000, 'pipe'],
          ['Basin mixer changeover', 'Remove an old basin mixer and fit a compatible replacement.', 1750, 'tap'],
          ['Tank supply shut-off check', 'Test the accessible tank shut-off and check for leaks around the inlet.', 1950, 'tank'],
        ],
      },
    ],
  },
  {
    key: 'spark',
    name: 'Demo Spark Electrical',
    ownerName: 'Demo Spark Owner',
    office: 'G-9, Islamabad',
    employeeCount: 13,
    description: 'Spark handles electrical safety checks, breaker faults, socket repairs and light replacements for homes and small businesses.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Spark electrical maintenance',
        branches: [
          ['Islamabad', 'G-9', 33.686, 73.032, 1750],
          ['Faisalabad', 'D Ground', 31.405, 73.113, 1400],
          ['Peshawar', 'Hayatabad Phase 3', 33.990, 71.438, 1400],
        ],
        services: [
          ['Residential safety inspection', 'Inspect accessible electrical points and list recommended follow-up work.', 2350, 'panel'],
          ['Breaker replacement assessment', 'Assess a suspected faulty breaker and check available compatible replacements.', 2000, 'panel'],
          ['Loose socket replacement', 'Replace an accessible worn outlet and check its operation.', 1600, 'panel'],
          ['Ceiling downlight changeover', 'Replace a compatible downlight in an existing ceiling opening.', 1500, 'lighting'],
        ],
      },
    ],
  },
];
