import type { MarketplaceCompany } from './demo-marketplace-data';

export const communityMarketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'terrace',
    name: 'Demo Terracepoint Home Services',
    ownerName: 'Demo Terracepoint Owner',
    office: 'Bahria Town, Lahore',
    employeeCount: 21,
    description: 'Maintenance for water systems and everyday electrical fixtures in homes and small offices.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Terracepoint water and sanitary fittings',
        branches: [
          ['Lahore', 'Bahria Town', 31.371, 74.192, 1500],
          ['Sheikhupura', 'Civil Lines', 31.713, 73.991, 1850],
        ],
        services: [
          ['Washroom tap tailpiece leak check', 'A plumber locates a drip where the washroom tap\'s threaded tailpiece meets the supply pipe.', 1750],
          ['Kitchen sink overflow fitting repair', 'Inspect the overflow connector for movement and reseat or replace an agreed fitting.', 2110],
          ['Rooftop hose bib mounting check', 'Inspect the accessible wall fixing and check the tap for movement and seepage.', 1820],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Terracepoint lights and controls',
        branches: [
          ['Lahore', 'Iqbal Town', 31.516, 74.29, 1720],
          ['Kasur', 'Model Town', 31.12, 74.44, 2040],
        ],
        services: [
          ['Porch ceiling-light lens replacement', 'Fit a compatible lens on the existing isolated porch fixture.', 1940],
          ['Wardrobe door-light switch check', 'Test the intact door-operated switch and check whether it controls the wardrobe light.', 2250],
          ['Indoor timer outlet diagnosis', 'Inspect a plug-in timer outlet and test its switching behavior.', 1870],
        ],
      },
    ],
  },
  {
    key: 'stonebridge',
    name: 'Demo Stonebridge Utility Care',
    ownerName: 'Demo Stonebridge Owner',
    office: 'City Centre, Dera Ismail Khan',
    employeeCount: 20,
    description: 'Water fitting and light-fixture work for homes and neighbourhood shops across the western corridor.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Stonebridge water fittings',
        branches: [
          ['Dera Ismail Khan', 'City Centre', 31.832, 70.901, 1640],
          ['Bannu', 'Township', 32.986, 70.605, 2130],
        ],
        services: [
          ['Under-basin trap alignment', 'Realign an accessible trap and check that the basin drains without seepage.', 1820],
          ['Rooftop pipe hanger check', 'Inspect the reachable support and check whether an exposed water pipe moves at the hanger.', 2390],
          ['Toilet angle-stop packing inspection', 'Check seepage around the accessible shut-off valve and recommend the right seal or replacement.', 1920],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Stonebridge lighting services',
        branches: [
          ['Bannu', 'Cantt', 32.986, 70.603, 1920],
          ['Kohat', 'Cantt', 33.582, 71.448, 1860],
        ],
        services: [
          ['Workshop emergency batten check', 'Check the closed light fitting and its test function for signs of a power or lamp fault.', 2200],
          ['Stair exit spotlight adjustment', 'Adjust the aim of a compatible existing stair spotlight and check its mounting.', 2050],
          ['Kitchen wall fan control check', 'Check an intact wall fan\'s switch or regulator and report intermittent control behavior.', 1780],
        ],
      },
    ],
  },
  {
    key: 'mistwater',
    name: 'Demo Mistwater Plumbing',
    ownerName: 'Demo Mistwater Owner',
    office: 'Kashrote, Gilgit',
    employeeCount: 13,
    description: 'Local repairs for pipe fittings, drains and household water storage in the upper valleys.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Mistwater water and drain care',
        branches: [
          ['Gilgit', 'Kashrote', 35.916, 74.31, 1780],
          ['Skardu', 'Hussainabad', 35.277, 75.694, 2000],
          ['Chilas', 'Main Bazaar', 35.417, 74.102, 1580],
        ],
        services: [
          ['Loft tank inlet gasket check', 'Check the visible inlet fitting and gasket for seepage or movement.', 1950],
          ['Courtyard tap wall union reseal', 'Inspect and reseal a compatible threaded union at an existing outdoor tap.', 2240],
          ['Shower grate drain clearing', 'Remove a reachable blockage from the shower drain and check normal flow.', 1780],
        ],
      },
    ],
  },
  {
    key: 'pinebrook',
    name: 'Demo Pinebrook Plumbing',
    ownerName: 'Demo Pinebrook Owner',
    office: 'Shah Mansoor, Swabi',
    employeeCount: 15,
    description: 'Household fixture and drainage services across selected Khyber Pakhtunkhwa towns.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Pinebrook house plumbing',
        branches: [
          ['Swabi', 'Shah Mansoor', 34.114, 72.472, 1760],
          ['Nowshera', 'Cantt', 34.002, 71.999, 1530],
          ['Mardan', 'Cantt', 34.196, 72.043, 1980],
        ],
        services: [
          ['Kitchen tap spray-head cleaning', 'Remove reachable deposits from the spray head and test the spray pattern.', 1990],
          ['Bath overflow cover seal change', 'Replace a compatible overflow cover seal if the accessible fitting is leaking.', 1730],
          ['Tank inlet flexible connector fitting', 'Fit a compatible flexible connection to the existing tank inlet and check for seepage.', 2250],
        ],
      },
    ],
  },
  {
    key: 'riverbend',
    name: 'Demo Riverbend Plumbing',
    ownerName: 'Demo Riverbend Owner',
    office: 'Military Road, Sukkur',
    employeeCount: 15,
    description: 'Plumbing for washrooms, water lines and utility sinks across upper Sindh.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Riverbend fixture maintenance',
        branches: [
          ['Sukkur', 'Military Road', 27.698, 68.849, 1560],
          ['Khairpur', 'Station Road', 27.522, 68.768, 1770],
          ['Larkana', 'Civil Lines', 27.562, 68.208, 2040],
        ],
        services: [
          ['Laundry drain hose adapter fitting', 'Fit a compatible adapter at the accessible washing machine drain outlet and test it.', 1780],
          ['Basin supply line isolation check', 'Test the accessible isolation fitting and look for leaks or restricted movement.', 1980],
          ['Rooftop tank draw-off seal repair', 'Inspect the accessible outlet seal and fit the agreed replacement.', 2300],
        ],
      },
    ],
  },
  {
    key: 'duneflow',
    name: 'Demo Duneflow Plumbing',
    ownerName: 'Demo Duneflow Owner',
    office: 'City Centre, Chaman',
    employeeCount: 14,
    description: 'Water supply fitting repairs for residences and shops in northern Balochistan.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Duneflow supply and fixture repair',
        branches: [
          ['Chaman', 'City Centre', 30.922, 66.455, 1740],
          ['Quetta', 'Jinnah Town', 30.214, 67.008, 1600],
          ['Zhob', 'Municipal Road', 31.344, 69.449, 2070],
        ],
        services: [
          ['Exterior elbow joint leak tracing', 'Locate seepage at an accessible outdoor elbow and advise on repairs.', 1960],
          ['Washroom basin water feed check', 'Check the existing basin inlet connectors and look for flow restriction or leakage.', 1790],
          ['Water tank outlet strainer fitting', 'Fit a compatible outlet screen at an accessible water tank connection.', 2300],
        ],
      },
    ],
  },
  {
    key: 'switchharbor',
    name: 'Demo Switchharbor Electrical',
    ownerName: 'Demo Switchharbor Owner',
    office: 'City Centre, Jacobabad',
    employeeCount: 16,
    description: 'Electrical lighting and accessory inspections for households and small stores in upper Sindh.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Switchharbor lights and outlets',
        branches: [
          ['Jacobabad', 'City Centre', 28.281, 68.437, 1810],
          ['Shikarpur', 'Station Road', 27.953, 68.641, 2050],
          ['Nawabshah', 'Sakrand Road', 26.239, 68.404, 1580],
        ],
        services: [
          ['Shop light-switch cover replacement', 'Fit a compatible cover at an existing isolated light switch position.', 2010],
          ['Courtyard bulkhead lens check', 'Inspect an intact bulkhead lens and seal for visible damage or loose seating.', 2250],
          ['Bedside outlet loading assessment', 'Inspect an existing outlet and ask about the equipment in use before advising.', 1790],
        ],
      },
    ],
  },
  {
    key: 'arcstone',
    name: 'Demo Arcstone Electrical',
    ownerName: 'Demo Arcstone Owner',
    office: 'Civil Lines, Jhelum',
    employeeCount: 18,
    description: 'Lighting, switches and fixture assessments for homes, clinics and small offices in northern Punjab.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Arcstone lighting and electrical checks',
        branches: [
          ['Jhelum', 'Civil Lines', 32.94, 73.727, 1850],
          ['Gujrat', 'Model Town', 32.588, 74.075, 2190],
          ['Mandi Bahauddin', 'Civil Lines', 32.588, 73.491, 1620],
        ],
        services: [
          ['Hallway downlight retainer check', 'Inspect the visible spring retainer and check whether the isolated downlight sits flush.', 2090],
          ['Clinic reception signlight check', 'Check the accessible fixture housing and report visible damage or failure.', 2460],
          ['Pantry outlet splash cover fitting', 'Fit a compatible splash-resistant cover to an existing appropriate outlet location.', 1840],
        ],
      },
    ],
  },
  {
    key: 'halobeam',
    name: 'Demo Halobeam Electrical',
    ownerName: 'Demo Halobeam Owner',
    office: 'Satellite Town, Gujranwala',
    employeeCount: 18,
    description: 'Service desks for indoor lights, sensor fittings and ventilation controls in central Punjab.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Halobeam everyday lighting',
        branches: [
          ['Gujranwala', 'Satellite Town', 32.163, 74.18, 1820],
          ['Hafizabad', 'Jalalpur Road', 32.072, 73.688, 2120],
          ['Narowal', 'Circular Road', 32.102, 74.878, 1630],
        ],
        services: [
          ['Dining pendant retaining ring check', 'Inspect a compatible pendant shade retaining ring and check for movement.', 2060],
          ['Porch motion detector mount check', 'Inspect the existing sealed detector housing and check whether its angle has shifted.', 2340],
          ['Apartment bathroom fan control test', 'Check how the existing sealed control switches the extractor fan.', 1860],
        ],
      },
    ],
  },
  {
    key: 'saffronvolt',
    name: 'Demo Saffronvolt Electrical',
    ownerName: 'Demo Saffronvolt Owner',
    office: 'Club Road, Bahawalpur',
    employeeCount: 17,
    description: 'Lighting, switches and socket accessories for small businesses and homes in southern Punjab.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Saffronvolt fixtures and controls',
        branches: [
          ['Bahawalpur', 'Club Road', 29.399, 71.671, 1890],
          ['Dera Ghazi Khan', 'Block 17', 30.047, 70.633, 2180],
          ['Layyah', 'College Road', 30.97, 70.944, 1600],
        ],
        services: [
          ['Bedroom dimmer wall plate inspection', 'Check the sealed dimmer plate for damage and test the light at varied settings.', 2140],
          ['Store track-end cover fitting', 'Fit a compatible insulating end cover to an existing isolated lighting track.', 2410],
          ['Entry door chime cover replacement', 'Fit a compatible closed chime cover and check normal operation.', 1820],
        ],
      },
    ],
  },
];
