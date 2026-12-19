import type { MarketplaceCompany } from './demo-marketplace-data';

export const frontierMarketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'summit',
    name: 'Demo Summitline Home Services',
    ownerName: 'Demo Summitline Owner',
    office: 'Jutial, Gilgit',
    employeeCount: 20,
    description: 'Residential plumbing and electrical maintenance with service desks across the northern valleys.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Water lines and fixture repairs',
        branches: [
          ['Gilgit', 'Jutial', 35.899, 74.328, 1750],
          ['Skardu', 'Sadpara Road', 35.287, 75.645, 2050],
        ],
        services: [
          ['Exterior pipe insulation inspection', 'Check cold-exposed pipe insulation and identify gaps around joints and valves.', 2000],
          ['Tank overflow elbow replacement', 'Fit a compatible elbow at the exposed tank overflow and check the connection.', 2300],
          ['Shower supply union seepage check', 'Check the accessible shower-water union for seepage and advise on replacement.', 1850],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Lighting and electrical accessories',
        branches: [
          ['Gilgit', 'Kashrote', 35.921, 74.316, 1950],
          ['Chilas', 'Main Bazaar', 35.418, 74.101, 1550],
        ],
        services: [
          ['Covered entry lantern fitting', 'Mount a compatible lantern at an existing covered entry light point.', 2200],
          ['Multiway hallway switch check', 'Check whether switches at both ends reliably control the same hall light.', 1800],
          ['Loft light fixture survey', 'Inspect the accessible loft light fixture and identify loose mounting or damage.', 1800],
        ],
      },
    ],
  },
  {
    key: 'harborstone',
    name: 'Demo Harborstone Utility Services',
    ownerName: 'Demo Harborstone Owner',
    office: 'New Town, Gwadar',
    employeeCount: 23,
    description: 'Plumbing and electrical upkeep for coastal homes, shops and shared utility rooms.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Coastal water fittings',
        branches: [
          ['Gwadar', 'New Town', 25.131, 62.329, 1700],
          ['Turbat', 'Satellite Town', 26.007, 63.052, 1940],
        ],
        services: [
          ['Outdoor pipe bracket assessment', 'Inspect the exterior pipe supports and flag loose or damaged brackets.', 1950],
          ['Cistern feed hose replacement', 'Fit a compatible feed hose to an existing toilet cistern and check for drips.', 2200],
          ['Kitchen wall tap leak tracing', 'Check accessible wall-tap joints to identify where leaking water originates.', 1800],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Protected fittings and lighting',
        branches: [
          ['Gwadar', 'Marine Drive', 25.121, 62.324, 2050],
          ['Khuzdar', 'Civil Lines', 27.815, 66.637, 1600],
        ],
        services: [
          ['Outdoor switch cover inspection', 'Inspect the accessible weatherproof switch cover and check its closure.', 2260],
          ['Shop fascia light fitting check', 'Inspect a shop fascia light for a loose fitting or visible water entry.', 1850],
          ['Covered parking bulkhead check', 'Check the bulkhead housing, lens and mount in a covered parking area.', 2100],
        ],
      },
    ],
  },
  {
    key: 'meadowpipe',
    name: 'Demo Meadowpipe Plumbing',
    ownerName: 'Demo Meadowpipe Owner',
    office: 'Madina Town, Okara',
    employeeCount: 14,
    description: 'Kitchen, garden and washroom plumbing for households in central Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Domestic water and tap maintenance',
        branches: [
          ['Okara', 'Madina Town', 30.817, 73.45, 1620],
          ['Pakpattan', 'College Road', 30.362, 73.386, 1420],
          ['Sahiwal', 'Civil Lines', 30.672, 73.101, 2050],
        ],
        services: [
          ['Deep basin drain flange reseal', 'Inspect and reseal the accessible drain flange on a utility basin.', 1850],
          ['Garden tap vacuum breaker check', 'Inspect the exposed accessory and check for a leak at its connections.', 1680],
          ['Under-counter filter shutoff replacement', 'Fit a compatible isolation valve at the accessible filter inlet.', 2340],
        ],
      },
    ],
  },
  {
    key: 'marshflow',
    name: 'Demo Marshflow Plumbing',
    ownerName: 'Demo Marshflow Owner',
    office: 'Ward 3, Badin',
    employeeCount: 13,
    description: 'Service desks for yard drains, fixture connections and rooftop water storage in lower Sindh.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Drains and water storage',
        branches: [
          ['Badin', 'Ward 3', 24.656, 68.839, 1580],
          ['Thatta', 'Makli Road', 24.758, 67.924, 1880],
          ['Hyderabad', 'Qasimabad', 25.394, 68.337, 1730],
        ],
        services: [
          ['Covered gutter outlet clearing', 'Clear a reachable obstruction at the outlet and check that water drains freely.', 1880],
          ['Tank access hatch seal inspection', 'Check the reachable hatch seal for cracks or gaps before replacing it.', 2140],
          ['Toilet side inlet washer fitting', 'Fit a compatible washer at the existing cistern feed connector and check for seepage.', 1920],
        ],
      },
    ],
  },
  {
    key: 'valvecrest',
    name: 'Demo Valvecrest Plumbing',
    ownerName: 'Demo Valvecrest Owner',
    office: 'Model Town, Bahawalpur',
    employeeCount: 16,
    description: 'Plumbing for water supply, rainwater outlets and sink repairs in southern Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Supply valves and wastewater fittings',
        branches: [
          ['Bahawalpur', 'Model Town B', 29.394, 71.674, 1880],
          ['Rahim Yar Khan', 'Model Town', 28.422, 70.304, 1510],
          ['Multan', 'Gulgasht', 30.214, 71.468, 1930],
        ],
        services: [
          ['Roof downpipe joint inspection', 'Inspect the accessible joint for movement, leakage or cracking.', 2120],
          ['Sink trap inspection cap reseal', 'Check the cleaning cap seal for a localized leak and refit it as needed.', 1740],
          ['Inline water valve handle replacement', 'Fit a compatible handle to an existing accessible isolation valve and confirm movement.', 2160],
        ],
      },
    ],
  },
  {
    key: 'glacierpipe',
    name: 'Demo Glacierpipe Plumbing',
    ownerName: 'Demo Glacierpipe Owner',
    office: 'Satellite Town, Muzaffarabad',
    employeeCount: 15,
    description: 'Residential fixture and water-line maintenance for homes and guest houses in Azad Jammu and Kashmir.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Residential plumbing checks',
        branches: [
          ['Muzaffarabad', 'Satellite Town', 34.371, 73.474, 1720],
          ['Bagh', 'Main Bazaar', 33.978, 73.775, 1600],
          ['Rawalakot', 'College Road', 33.862, 73.75, 2050],
        ],
        services: [
          ['Bath waste fitting leak check', 'Inspect the reachable bath waste and identify whether its flange or visible tailpiece is leaking.', 1960],
          ['Two-handle basin tap stem inspection', 'Check the accessible tap stem for wear causing a drip or tight movement.', 1810],
          ['Yard hose elbow seal replacement', 'Replace a compatible gasket in an accessible yard hose elbow and test for drips.', 2260],
        ],
      },
    ],
  },
  {
    key: 'ambervolt',
    name: 'Demo Ambervolt Electrical',
    ownerName: 'Demo Ambervolt Owner',
    office: 'City Area, Mirpur',
    employeeCount: 16,
    description: 'Switch, lighting and electrical-accessory work for homes, offices and small shops.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Indoor fittings and switches',
        branches: [
          ['Mirpur', 'Sector F-1', 33.139, 73.753, 1780],
          ['Kotli', 'Main Bazaar', 33.522, 73.899, 1910],
          ['Muzaffarabad', 'Upper Chatter', 34.363, 73.479, 1480],
        ],
        services: [
          ['Dimmable wall lamp compatibility check', 'Check whether the existing wall lamp and sealed dimmer operate smoothly together.', 2010],
          ['Shop ceiling track connector inspection', 'Inspect the accessible track join and check for poor contact or fixture movement.', 2160],
          ['Bedroom switch backplate fitting', 'Fit a compatible new backplate at an existing switched-off bedroom outlet point.', 1680],
        ],
      },
    ],
  },
  {
    key: 'circuitgrove',
    name: 'Demo Circuitgrove Electrical',
    ownerName: 'Demo Circuitgrove Owner',
    office: 'University Town, Abbottabad',
    employeeCount: 17,
    description: 'Lights, accessory and ventilation inspections for households in the Hazara region and nearby cities.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Lighting and ventilation checks',
        branches: [
          ['Abbottabad', 'Jinnahabad', 34.185, 73.244, 1910],
          ['Mansehra', 'Kashmir Road', 34.328, 73.198, 2150],
          ['Haripur', 'Khalabat Township', 33.967, 72.94, 1530],
        ],
        services: [
          ['Garage ceiling motion sensor check', 'Check whether the installed sensor detects movement and commands its linked light.', 2150],
          ['Extractor grille and switch assessment', 'Inspect the grille and control for physical damage, noise and intermittent operation.', 2490],
          ['Wardrobe LED rail fitting', 'Fit a compatible light rail at an existing isolated wardrobe light point.', 1750],
        ],
      },
    ],
  },
  {
    key: 'citybeam',
    name: 'Demo Citybeam Electrical',
    ownerName: 'Demo Citybeam Owner',
    office: 'DHA Phase 2, Rawalpindi',
    employeeCount: 18,
    description: 'Electrical accessory repairs and practical lighting inspection across the twin cities and beyond.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Home and office illumination',
        branches: [
          ['Rawalpindi', 'DHA Phase 2', 33.522, 73.158, 1950],
          ['Islamabad', 'E-11', 33.702, 72.986, 2070],
          ['Mardan', 'Cantt', 34.198, 72.033, 1510],
        ],
        services: [
          ['Apartment corridor lamp diffuser check', 'Inspect the accessible diffuser and fasteners for cracks or loose seating.', 2200],
          ['Office recessed panel bracket inspection', 'Check the visible bracket and edge seating of an existing office LED panel.', 2360],
          ['Study room outlet faceplate check', 'Inspect the accessible outlet cover and check for movement or visible damage.', 1700],
        ],
      },
    ],
  },
  {
    key: 'lumenridge',
    name: 'Demo Lumenridge Electrical',
    ownerName: 'Demo Lumenridge Owner',
    office: 'Saidu Sharif Road, Mingora',
    employeeCount: 19,
    description: 'Electrical maintenance and lighting checks for homes, guest houses and small stores across Khyber Pakhtunkhwa.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Guest house and retail electrical',
        branches: [
          ['Mingora', 'Saidu Sharif Road', 34.77, 72.36, 1840],
          ['Swabi', 'Shah Mansoor Township', 34.111, 72.47, 2130],
          ['Chitral', 'Main Bazaar', 35.845, 71.786, 1540],
        ],
        services: [
          ['Guest room reading lamp check', 'Inspect the reading light and accessible control for flicker or loose mounting.', 2050],
          ['Retail ceiling strip diffuser fitting', 'Replace a compatible snap-on diffuser on an isolated strip light.', 2420],
          ['Exterior wall light housing assessment', 'Inspect exterior housing and mounting for visible weather or impact damage.', 1800],
        ],
      },
    ],
  },
];
