import type { MarketplaceCompany } from './demo-marketplace-data';

export const tradeAreaMarketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'alderwick',
    name: 'Demo Alderwick Home Utilities',
    ownerName: 'Demo Alderwick Owner',
    office: 'Civil Lines, Karachi',
    employeeCount: 26,
    description: 'Plumbing, ventilation and fixture maintenance for apartments and street-facing shops.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Alderwick water connections',
        branches: [
          ['Karachi', 'Civil Lines', 24.852, 67.026, 1670],
          ['Karachi', 'Federal B Area', 24.927, 67.068, 1890],
        ],
        services: [
          ['Basin trap compression leak check', 'Trace moisture around the exposed trap nut and check the seal fit.', 1850],
          ['Exterior pipe sleeve inspection', 'Check the visible collar at a wall penetration for movement or moisture.', 2060],
          ['Household sediment screen washer fitting', 'Fit a compatible washer on the accessible screen housing and test for drips.', 2110],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Alderwick ventilation and lighting',
        branches: [
          ['Karachi', 'Clifton Block 5', 24.824, 67.037, 1880],
          ['Hyderabad', 'Latifabad Unit 7', 25.359, 68.357, 2150],
        ],
        services: [
          ['Bathroom extractor grille refit', 'Check the grille clips and secure the existing compatible cover.', 2100],
          ['Stairwell wall light shade fitting', 'Align a matching shade on the existing isolated wall fixture.', 2310],
          ['Kitchen switched socket check', 'Test the intact outlet switch and report any intermittent contact.', 2050],
        ],
      },
    ],
  },
  {
    key: 'mosaicpeak',
    name: 'Demo Mosaic Peak Property Services',
    ownerName: 'Demo Mosaic Peak Owner',
    office: 'Valencia Town, Lahore',
    employeeCount: 27,
    description: 'Work on water fittings and entry lighting for residences and small commercial premises.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Mosaic Peak washroom and utility water',
        branches: [
          ['Lahore', 'Valencia Town', 31.387, 74.248, 1720],
          ['Kasur', 'College Road', 31.121, 74.448, 1880],
        ],
        services: [
          ['Cistern flush button cap refit', 'Inspect the push-button cap and check whether it returns smoothly.', 1840],
          ['Laundry sink drain basket clearing', 'Lift the accessible basket, clear debris and check normal drainage.', 2020],
          ['Terrace water splitter leak check', 'Inspect the exposed threaded joints on an existing two-way splitter.', 2190],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Mosaic Peak entry lighting and controls',
        branches: [
          ['Lahore', 'Johar Town', 31.468, 74.274, 1850],
          ['Sheikhupura', 'Company Bagh', 31.712, 73.985, 2160],
        ],
        services: [
          ['Garage driveway floodlight aiming', 'Adjust the mount of an existing enclosed floodlight and check its coverage.', 2110],
          ['Entry wireless chime function check', 'Test the existing pairing and identify whether the chime responds consistently.', 2270],
          ['Utility bulkhead glass cover refit', 'Check the glass and seal and refit the cover to the isolated housing.', 2040],
        ],
      },
    ],
  },
  {
    key: 'juniperyard',
    name: 'Demo Juniper Yard Home Care',
    ownerName: 'Demo Juniper Yard Owner',
    office: 'G-11, Islamabad',
    employeeCount: 25,
    description: 'Apartment repairs for bathroom fixtures, outdoor taps and everyday lighting controls.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Juniper Yard bathroom and terrace plumbing',
        branches: [
          ['Islamabad', 'G-11', 33.668, 72.991, 1840],
          ['Rawalpindi', 'Chaklala Scheme 3', 33.582, 73.092, 2020],
        ],
        services: [
          ['Shower outlet elbow replacement', 'Match the existing thread to a suitable elbow and check the join for seepage.', 2110],
          ['Garden tap wall flange inspection', 'Check how the accessible flange sits against the wall and locate visible moisture.', 2270],
          ['Roof tank inlet tail nut fitting', 'Fit a compatible nut and inspect the accessible inlet while the tank fills.', 2360],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Juniper Yard lights and fan controls',
        branches: [
          ['Islamabad', 'I-8', 33.668, 73.074, 1900],
          ['Rawalpindi', 'Gulraiz', 33.561, 73.109, 2190],
        ],
        services: [
          ['Lounge dimmer response check', 'Test the existing closed control through its usual brightness range.', 2120],
          ['Balcony motion light adjustment', 'Aim the intact sensor and check the area where it turns on.', 2420],
          ['Fan switch pull knob fitting', 'Fit a matching pull knob to the external cord and verify switch travel.', 2040],
        ],
      },
    ],
  },
  {
    key: 'springarch',
    name: 'Demo Springarch Plumbing',
    ownerName: 'Demo Springarch Owner',
    office: 'Shadman, Lahore',
    employeeCount: 18,
    description: 'Small repairs for basin fittings, laundry supplies and balcony drains.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Springarch basin and balcony plumbing',
        branches: [
          ['Lahore', 'Shadman', 31.54, 74.328, 1600],
          ['Muridke', 'Main Bazaar', 31.802, 74.252, 1790],
          ['Kasur', 'Kot Azam Khan', 31.114, 74.444, 1940],
        ],
        services: [
          ['Basin drain lift lever alignment', 'Align the exposed linkage and check that the plug opens and closes evenly.', 1780],
          ['Laundry cold-water connector check', 'Inspect the visible connection from the supply tap to the washer hose.', 2050],
          ['Balcony floor drain screen cleaning', 'Remove reachable buildup from the screen and confirm the outlet drains.', 2190],
        ],
      },
    ],
  },
  {
    key: 'rainspur',
    name: 'Demo Rainspur Plumbing',
    ownerName: 'Demo Rainspur Owner',
    office: 'Nishatabad, Faisalabad',
    employeeCount: 16,
    description: 'Water supply and washroom fixture care for households in central Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Rainspur pump fittings and washrooms',
        branches: [
          ['Faisalabad', 'Nishatabad', 31.459, 73.101, 1560],
          ['Jhang', 'Civil Lines', 31.268, 72.323, 1820],
          ['Toba Tek Singh', 'Jhang Road', 30.974, 72.473, 1960],
        ],
        services: [
          ['Household pump check valve inspection', 'Check the external joint for seepage and note signs of reverse flow.', 1830],
          ['Kitchen mixer spout swivel reseal', 'Inspect the swivel joint and fit a compatible seal when accessible.', 2160],
          ['Toilet inlet valve seal replacement', 'Match the seal to the existing inlet valve and verify a normal refill.', 2040],
        ],
      },
    ],
  },
  {
    key: 'fountainrail',
    name: 'Demo Fountainrail Plumbing',
    ownerName: 'Demo Fountainrail Owner',
    office: 'New Multan Colony, Multan',
    employeeCount: 18,
    description: 'Kitchen and washroom repairs plus exposed drainage fittings for homes and small offices.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Fountainrail taps and drainage fittings',
        branches: [
          ['Multan', 'New Multan Colony', 30.212, 71.513, 1630],
          ['Lodhran', 'Multan Road', 29.542, 71.633, 1860],
          ['Vehari', 'College Road', 30.042, 72.352, 2030],
        ],
        services: [
          ['Utility sink tap mounting check', 'Check the mounting nut below the sink and identify movement at the tap body.', 1840],
          ['Porch drain tee inspection', 'Inspect the accessible tee for a gap, crack or loose joint.', 2210],
          ['Shower hand spray fitting', 'Fit a compatible hand spray to the existing hose and check for leaks.', 2110],
        ],
      },
    ],
  },
  {
    key: 'willowjet',
    name: 'Demo Willowjet Plumbing',
    ownerName: 'Demo Willowjet Owner',
    office: 'Defence, Hyderabad',
    employeeCount: 16,
    description: 'Shower drains, washroom water supplies and pump connection checks in lower Sindh.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Willowjet washroom and pump fittings',
        branches: [
          ['Hyderabad', 'Defence', 25.374, 68.35, 1660],
          ['Mirpur Khas', 'Satellite Town', 25.527, 69.021, 1840],
          ['Nawabshah', 'Civil Lines', 26.243, 68.41, 2050],
        ],
        services: [
          ['Shower grate frame seal check', 'Check the grout line and visible gasket around the grate for seepage.', 1910],
          ['Hand spray shutoff joint inspection', 'Look for moisture or movement around the accessible line connection.', 2130],
          ['Water pump drain plug seal check', 'Inspect the external drain plug and check the seat and gasket.', 2230],
        ],
      },
    ],
  },
  {
    key: 'oaksluice',
    name: 'Demo Oaksluice Plumbing',
    ownerName: 'Demo Oaksluice Owner',
    office: 'Hayatabad, Peshawar',
    employeeCount: 17,
    description: 'Maintenance for shutoff fittings, cisterns and household supply filters in the Peshawar valley.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Oaksluice shutoffs and supply filters',
        branches: [
          ['Peshawar', 'Hayatabad', 33.982, 71.448, 1760],
          ['Mardan', 'Baghdada', 34.203, 72.053, 2010],
          ['Swabi', 'Zaida Road', 34.113, 72.477, 2180],
        ],
        services: [
          ['Sink shutoff knob and seal check', 'Check the exposed knob and stem for movement or dripping.', 1990],
          ['Cistern overflow tube alignment', 'Check that the existing overflow connection is seated and unobstructed.', 2220],
          ['Inlet filter bowl gasket replacement', 'Fit a matching gasket to a serviceable filter and test the join.', 2330],
        ],
      },
    ],
  },
  {
    key: 'coralwell',
    name: 'Demo Coralwell Plumbing',
    ownerName: 'Demo Coralwell Owner',
    office: 'Jinnah Town, Quetta',
    employeeCount: 15,
    description: 'Sink drainage and terrace water fittings for homes in Balochistan.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Coralwell sink and garden plumbing',
        branches: [
          ['Quetta', 'Jinnah Town', 30.218, 67.015, 1690],
          ['Sibi', 'Station Road', 29.546, 67.872, 1970],
          ['Khuzdar', 'City Centre', 27.811, 66.612, 2160],
        ],
        services: [
          ['Sink trap hose bracket inspection', 'Check the bracket supports the flexible hose and look for visible damage.', 1940],
          ['Terrace irrigation adapter fitting', 'Fit a compatible adapter at the accessible water outlet and test the join.', 2150],
          ['Vessel sink tap supply line fitting', 'Connect a matching accessible supply line and check for seepage.', 2300],
        ],
      },
    ],
  },
  {
    key: 'glassvolt',
    name: 'Demo Glassvolt Electrical',
    ownerName: 'Demo Glassvolt Owner',
    office: 'Gulberg III, Lahore',
    employeeCount: 19,
    description: 'Lighting and outlet checks for small studios, apartments and retail premises.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Glassvolt vanity lights and outlets',
        branches: [
          ['Lahore', 'Gulberg III', 31.51, 74.346, 1810],
          ['Gujranwala', 'Peoples Colony', 32.138, 74.209, 2070],
          ['Sialkot', 'Cantt', 32.512, 74.552, 2210],
        ],
        services: [
          ['Vanity light bar cover inspection', 'Check the diffuser for damage and verify its fit on the existing housing.', 2090],
          ['Desk light adapter function check', 'Test a compatible intact adapter with the existing light for stable operation.', 2280],
          ['Office socket extender condition check', 'Inspect the accessible socket extender and check for looseness or wear.', 2340],
        ],
      },
    ],
  },
  {
    key: 'citrusspark',
    name: 'Demo Citrusspark Electrical',
    ownerName: 'Demo Citrusspark Owner',
    office: 'Model Town, Sargodha',
    employeeCount: 18,
    description: 'Indoor lamp fittings and exterior lighting sensors in central and western Punjab.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Citrusspark lamp fittings and sensors',
        branches: [
          ['Sargodha', 'Model Town', 32.082, 72.67, 1730],
          ['Chakwal', 'Talagang Road', 32.926, 72.847, 1970],
          ['Mianwali', 'College Road', 32.585, 71.526, 2140],
        ],
        services: [
          ['Desk lampshade finial replacement', 'Fit a matching finial and check that the shade is held securely.', 1950],
          ['Twin floodlight sensor test', 'Check whether the existing enclosed sensor responds within the expected area.', 2200],
          ['Indoor emergency light button test', 'Check the response of the test button and report visible faults.', 2320],
        ],
      },
    ],
  },
  {
    key: 'northrelay',
    name: 'Demo Northrelay Electrical',
    ownerName: 'Demo Northrelay Owner',
    office: 'Nawanshehr, Abbottabad',
    employeeCount: 17,
    description: 'Fan controls and lamp fittings for households and small shops in Hazara.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Northrelay lighting and door chimes',
        branches: [
          ['Abbottabad', 'Nawanshehr', 34.159, 73.239, 1810],
          ['Haripur', 'Main Bazaar', 34, 72.936, 1990],
          ['Mansehra', 'Shinkiari Road', 34.323, 73.203, 2100],
        ],
        services: [
          ['Laundry extractor switch check', 'Test the accessible wall switch and check for intermittent response.', 2000],
          ['Wall lamp bayonet bulb fitting', 'Fit a compatible bulb of the specified rating and verify light output.', 2110],
          ['Shop doorbell cradle refit', 'Secure the external mounting cradle of the existing wireless bell.', 2290],
        ],
      },
    ],
  },
  {
    key: 'copperhalo',
    name: 'Demo Copperhalo Electrical',
    ownerName: 'Demo Copperhalo Owner',
    office: 'Civic Centre, Bahria Town, Rawalpindi',
    employeeCount: 20,
    description: 'Pendant fixtures, switches and work lights for homes and small studios.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Copperhalo pendants and work lights',
        branches: [
          ['Rawalpindi', 'Bahria Town Phase 4', 33.551, 73.124, 1930],
          ['Islamabad', 'G-9', 33.687, 73.031, 2240],
          ['Jhelum', 'Civil Lines', 32.94, 73.728, 2100],
        ],
        services: [
          ['Pendant socket cover inspection', 'Check the shade socket cover for changes in fit around the closed fitting.', 2190],
          ['Study rocker switch plate refit', 'Check and refit the compatible faceplate on the existing isolated switch.', 2430],
          ['Utility LED diffuser clip replacement', 'Replace damaged compatible clips and check the closed diffuser sits evenly.', 2240],
        ],
      },
    ],
  },
  {
    key: 'daybreak',
    name: 'Demo Daybreak Electrical',
    ownerName: 'Demo Daybreak Owner',
    office: 'Makki Masjid Road, Sukkur',
    employeeCount: 17,
    description: 'Practical corridor, porch and stairwell lighting work for homes and shops across upper Sindh.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Daybreak entry and corridor lighting',
        branches: [
          ['Sukkur', 'Makki Masjid Road', 27.7, 68.859, 1650],
          ['Shikarpur', 'Clock Tower', 27.954, 68.64, 1900],
          ['Khairpur', 'Luqman', 27.527, 68.751, 2150],
        ],
        services: [
          ['Corridor occupancy light alignment', 'Check the direction and entrance coverage of the existing sealed occupancy light.', 1880],
          ['Exterior stair bulkhead check', 'Inspect the cover, external seal and mount of the stair landing light.', 2150],
          ['Covered porch recessed light baffle refit', 'Seat a compatible baffle and check how the finished trim sits.', 2280],
        ],
      },
    ],
  },
  {
    key: 'prismwire',
    name: 'Demo Prismwire Electrical',
    ownerName: 'Demo Prismwire Owner',
    office: 'Upper Plate, Muzaffarabad',
    employeeCount: 18,
    description: 'Door entry controls, work lights and outlet accessories in Azad Kashmir.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Prismwire entry controls and utility lights',
        branches: [
          ['Muzaffarabad', 'Upper Plate', 34.371, 73.479, 1800],
          ['Mirpur', 'Sector F-1', 33.145, 73.75, 2090],
          ['Kotli', 'Main Bazaar', 33.517, 73.903, 2230],
        ],
        services: [
          ['Exterior wireless bell button check', 'Inspect the close-fitting casing and check whether the paired bell responds.', 2030],
          ['Workshop linear light diffuser fitting', 'Match a replacement diffuser to the existing enclosed linear light.', 2310],
          ['Desk socket extension test', 'Test an intact extension outlet and report inconsistent contact.', 2420],
        ],
      },
    ],
  },
];
