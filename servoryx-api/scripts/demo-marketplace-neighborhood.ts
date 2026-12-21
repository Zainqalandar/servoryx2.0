import type { MarketplaceCompany } from './demo-marketplace-data';

export const neighborhoodMarketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'brassleaf',
    name: 'Demo Brassleaf Home Utilities',
    ownerName: 'Demo Brassleaf Owner',
    office: 'Model Town, Lahore',
    employeeCount: 25,
    description: 'Water fitting, ventilation and lighting maintenance for family homes and small shops.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Brassleaf water fixtures',
        branches: [
          ['Lahore', 'Model Town', 31.481, 74.323, 1550],
          ['Sheikhupura', 'Housing Colony', 31.724, 73.982, 1850],
        ],
        services: [
          ['Garden tap coupling leak check', 'Inspect the hose coupling and fit a matching washer if needed.', 1750],
          ['Utility basin overflow pipe repair', 'Check the accessible overflow pipe for cracks or a loose connection.', 2150],
          ['Cold water union leak inspection', 'Locate seepage at an exposed union and identify the worn seal or fitting.', 1950],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Brassleaf lighting and ventilation',
        branches: [
          ['Lahore', 'Township', 31.453, 74.306, 1750],
          ['Kasur', 'Railway Road', 31.119, 74.449, 2050],
        ],
        services: [
          ['Wall fan isolator function check', 'Inspect the external switch and check whether it reliably isolates the fan.', 1920],
          ['Outdoor eave light alignment', 'Align a compatible sealed light and check the direction of its beam.', 2240],
          ['Cabinet light end cover fitting', 'Fit a compatible cover to the end of an existing enclosed lighting strip.', 1820],
        ],
      },
    ],
  },
  {
    key: 'tidegate',
    name: 'Demo Tidegate Property Works',
    ownerName: 'Demo Tidegate Owner',
    office: 'PECHS, Karachi',
    employeeCount: 28,
    description: 'Residential water supply, drainage and electrical fixture maintenance in lower Sindh.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Tidegate water and drainage',
        branches: [
          ['Karachi', 'PECHS', 24.865, 67.065, 1630],
          ['Thatta', 'Civil Lines', 24.750, 67.924, 1910],
        ],
        services: [
          ['Cistern inlet hose leak check', 'Inspect the exposed inlet hose and its seals for movement or seepage.', 1880],
          ['Patio channel drain clearing', 'Clear reachable buildup below the grate and test that water flows away.', 2200],
          ['Roof tank ball valve alignment', 'Check the accessible shutoff mechanism and test its fill level.', 2150],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Tidegate switches and fittings',
        branches: [
          ['Karachi', 'Bahadurabad', 24.883, 67.067, 1710],
          ['Hyderabad', 'Qasimabad', 25.403, 68.331, 2020],
        ],
        services: [
          ['Entrance switch cover refitting', 'Check a two-switch faceplate and seat a compatible cover securely.', 1910],
          ['Garage utility light diffuser fitting', 'Refit a compatible frosted diffuser on an existing closed light housing.', 2370],
          ['Laundry outlet condition check', 'Assess the accessible outlet and report signs of wear or unreliable contact.', 2000],
        ],
      },
    ],
  },
  {
    key: 'slatewell',
    name: 'Demo Slatewell Home Care',
    ownerName: 'Demo Slatewell Owner',
    office: 'G-10, Islamabad',
    employeeCount: 24,
    description: 'Plumbing and electrical maintenance for apartments, walk-up buildings and small offices.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Slatewell sink and supply repairs',
        branches: [
          ['Islamabad', 'G-10', 33.676, 73.012, 1800],
          ['Rawalpindi', 'Satellite Town', 33.646, 73.081, 1990],
        ],
        services: [
          ['Kitchen spray diverter check', 'Check that the diverter switches flow between the spout and spray head.', 2040],
          ['Basin drain plug fitting repair', 'Inspect where the plug sits and reseat or replace the agreed fitting.', 2250],
          ['Utility wall pipe collar inspection', 'Check the collar around a visible pipe for gaps, looseness or moisture.', 1920],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Slatewell controls and fixtures',
        branches: [
          ['Islamabad', 'F-11', 33.681, 72.987, 1950],
          ['Haripur', 'Khalabat Township', 34.028, 72.924, 2080],
        ],
        services: [
          ['Pendant ceiling cover inspection', 'Check the ceiling cover for fit and wear around the pendant cord.', 2160],
          ['Desk lamp plug timer test', 'Test whether an existing plug timer switches a compatible lamp as set.', 2290],
          ['Wall fan regulator knob fitting', 'Fit a compatible knob and check how it moves across the settings.', 1980],
        ],
      },
    ],
  },
  {
    key: 'amberflow',
    name: 'Demo Amberflow Plumbing',
    ownerName: 'Demo Amberflow Owner',
    office: 'Madina Town, Faisalabad',
    employeeCount: 17,
    description: 'Fixture repairs and drain maintenance for homes in Faisalabad and adjoining towns.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Amberflow tap and drain maintenance',
        branches: [
          ['Faisalabad', 'Madina Town', 31.420, 73.122, 1510],
          ['Jhang', 'Satellite Town', 31.267, 72.329, 1840],
          ['Toba Tek Singh', 'Railway Road', 30.969, 72.483, 1950],
        ],
        services: [
          ['Floor drain flange seal check', 'Check for a gap or movement around the drain flange and identify a suitable seal.', 1750],
          ['Kitchen mixer cartridge replacement', 'Match a cartridge to the existing mixer and test both water feeds.', 2200],
          ['Bathroom bib tap washer fitting', 'Fit a compatible washer and check whether the tap shuts off cleanly.', 1690],
        ],
      },
    ],
  },
  {
    key: 'fieldstone',
    name: 'Demo Fieldstone Plumbing',
    ownerName: 'Demo Fieldstone Owner',
    office: 'Gulgasht Colony, Multan',
    employeeCount: 19,
    description: 'Washroom fittings and exposed pipe maintenance for households and offices in southern Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Fieldstone washroom and pipe repair',
        branches: [
          ['Multan', 'Gulgasht Colony', 30.221, 71.472, 1620],
          ['Lodhran', 'Railway Road', 29.536, 71.634, 1740],
          ['Vehari', 'D-Block', 30.040, 72.353, 1960],
        ],
        services: [
          ['Toilet flush lever linkage repair', 'Check the lever in the cistern and secure or replace a compatible linkage.', 1860],
          ['Pedestal basin waste seal check', 'Trace moisture at the drain connection and inspect the accessible seal.', 1990],
          ['Utility pipe support clip fitting', 'Fit a compatible clip to support an exposed pipe without restricting it.', 2070],
        ],
      },
    ],
  },
  {
    key: 'aquacrest',
    name: 'Demo Aquacrest Plumbing',
    ownerName: 'Demo Aquacrest Owner',
    office: 'Dar-ul-Islam Colony, Attock',
    employeeCount: 16,
    description: 'Kitchen waste lines, water filters and utility fixtures for homes around northern Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Aquacrest filters and fixture repairs',
        branches: [
          ['Attock', 'Dar-ul-Islam Colony', 33.764, 72.359, 1730],
          ['Chakwal', 'Talagang Road', 32.926, 72.844, 1960],
          ['Jhelum', 'Machine Mohalla', 32.939, 73.731, 1870],
        ],
        services: [
          ['Household inlet filter bowl inspection', 'Check the visible filter bowl for sediment, cracking or seepage at the seal.', 1940],
          ['Dishwasher drain hose clamp fitting', 'Fit a compatible clamp to an accessible drain hose connection and test for leaks.', 2190],
          ['Utility sink trap cap reseal', 'Check the cleanout cap and replace its compatible gasket if needed.', 2090],
        ],
      },
    ],
  },
  {
    key: 'orchardrun',
    name: 'Demo Orchardrun Plumbing',
    ownerName: 'Demo Orchardrun Owner',
    office: 'Farid Town, Sahiwal',
    employeeCount: 14,
    description: 'Fixtures, garden water connections and indoor drain checks in the Sahiwal division.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Orchardrun water and drain repairs',
        branches: [
          ['Sahiwal', 'Farid Town', 30.677, 73.114, 1560],
          ['Okara', 'Depalpur Road', 30.804, 73.457, 1780],
          ['Pakpattan', 'College Road', 30.339, 73.391, 1890],
        ],
        services: [
          ['Garden standpipe vacuum breaker check', 'Inspect a hose fitting for leaks or damage and identify a compatible replacement.', 1780],
          ['Kitchen sink basket strainer reseal', 'Inspect the basket-to-sink seal and test for seepage after fitting.', 2050],
          ['Drain cleanout plug leak repair', 'Inspect the reachable plug and replace its approved seal if worn.', 2090],
        ],
      },
    ],
  },
  {
    key: 'brooklane',
    name: 'Demo Brooklane Plumbing',
    ownerName: 'Demo Brooklane Owner',
    office: 'University Town, Peshawar',
    employeeCount: 18,
    description: 'Tap, shower and water storage maintenance across the Peshawar valley.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Brooklane taps and tank fittings',
        branches: [
          ['Peshawar', 'University Town', 34.002, 71.526, 1670],
          ['Nowshera', 'GT Road', 34.012, 71.984, 1860],
          ['Mardan', 'Sheikh Maltoon Town', 34.164, 72.045, 2110],
        ],
        services: [
          ['Basin lever tap drip inspection', 'Check the lever action and identify where water continues to drip.', 1880],
          ['Shower hose swivel seal replacement', 'Fit a compatible seal to the swivel coupling and test it under normal flow.', 2070],
          ['Household tank float arm inspection', 'Check the visible float mechanism and confirm whether the fill level is consistent.', 2220],
        ],
      },
    ],
  },
  {
    key: 'wellspring',
    name: 'Demo Wellspring Plumbing',
    ownerName: 'Demo Wellspring Owner',
    office: 'Satellite Town, Quetta',
    employeeCount: 15,
    description: 'Bathroom fittings, balcony drains and accessible water supply repairs in Balochistan.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Wellspring bathroom and drain care',
        branches: [
          ['Quetta', 'Satellite Town', 30.183, 67.026, 1680],
          ['Sibi', 'Civil Lines', 29.545, 67.883, 1910],
          ['Loralai', 'College Road', 30.371, 68.600, 2050],
        ],
        services: [
          ['Shower diverter handle seal inspection', 'Inspect the visible handle seal and check whether seepage affects its movement.', 1920],
          ['Balcony drain leaf guard fitting', 'Fit a suitable guard over an accessible outlet and test that water drains.', 2130],
          ['Basin shutoff valve joint check', 'Check the accessible joint around the valve for dripping, moisture or looseness.', 2170],
        ],
      },
    ],
  },
  {
    key: 'lumenforge',
    name: 'Demo Lumenforge Electrical',
    ownerName: 'Demo Lumenforge Owner',
    office: 'Wapda Town, Gujranwala',
    employeeCount: 20,
    description: 'Indoor lights, outdoor outlets and common controls for homes and neighbourhood stores.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Lumenforge lights and controls',
        branches: [
          ['Gujranwala', 'Wapda Town', 32.183, 74.211, 1730],
          ['Sialkot', 'Kashmir Road', 32.524, 74.542, 2020],
          ['Gujrat', 'Railway Road', 32.573, 74.073, 2160],
        ],
        services: [
          ['Hallway occupancy sensor lens check', 'Inspect the lens and test the response of a compatible existing sensor.', 1960],
          ['Shelf reading spotlight adjustment', 'Check the mounting and direct the beam toward the reading area.', 2210],
          ['Courtyard outlet lid replacement', 'Fit a compatible lid to an existing outdoor-rated socket enclosure.', 2290],
        ],
      },
    ],
  },
  {
    key: 'relaycraft',
    name: 'Demo Relaycraft Electrical',
    ownerName: 'Demo Relaycraft Owner',
    office: 'Queens Road, Sukkur',
    employeeCount: 17,
    description: 'Plug-in lighting, fixed fixture maintenance and room controls across upper Sindh.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Relaycraft household controls',
        branches: [
          ['Sukkur', 'Queens Road', 27.697, 68.866, 1590],
          ['Khairpur', 'Civil Hospital Road', 27.524, 68.763, 1870],
          ['Larkana', 'Station Road', 27.555, 68.213, 1990],
        ],
        services: [
          ['Hallway plug-in nightlight test', 'Test the switch of an existing nightlight and report intermittent operation.', 1750],
          ['Cupboard LED strip mounting check', 'Check whether an enclosed light strip sits securely in its mount.', 2060],
          ['Exhaust fan timer function check', 'Check the timer settings and report whether the fan stops as expected.', 2180],
        ],
      },
    ],
  },
  {
    key: 'sparkcanopy',
    name: 'Demo Sparkcanopy Electrical',
    ownerName: 'Demo Sparkcanopy Owner',
    office: 'Mandian, Abbottabad',
    employeeCount: 18,
    description: 'Entry lights, doorbell fittings and small-shop lighting for the Hazara region.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Sparkcanopy indoor and entry lighting',
        branches: [
          ['Abbottabad', 'Mandian', 34.177, 73.218, 1830],
          ['Mansehra', 'Kashmir Road', 34.333, 73.208, 2090],
          ['Haripur', 'GT Road', 33.995, 72.930, 1970],
        ],
        services: [
          ['Garden spike light housing inspection', 'Check the enclosed fitting for cracks, movement or poor alignment.', 2070],
          ['Gate doorbell button check', 'Check the operation and seating of an intact surface-mounted doorbell plate.', 2050],
          ['Shop ceiling spot aiming', 'Align an adjustable spotlight with the display and check its mount.', 2250],
        ],
      },
    ],
  },
  {
    key: 'voltmeadow',
    name: 'Demo Voltmeadow Electrical',
    ownerName: 'Demo Voltmeadow Owner',
    office: 'Model Town A, Bahawalpur',
    employeeCount: 17,
    description: 'Household lighting and outlet checks for homes and small offices in southern Punjab.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Voltmeadow lights and socket checks',
        branches: [
          ['Bahawalpur', 'Model Town A', 29.392, 71.667, 1660],
          ['Rahim Yar Khan', 'Satellite Town', 28.427, 70.298, 1920],
          ['Multan', 'Shah Rukn-e-Alam', 30.201, 71.506, 2100],
        ],
        services: [
          ['Ceiling lamp shade ring replacement', 'Match a retaining ring to a shade and verify that it sits securely.', 1810],
          ['Garage diffuser clip fitting', 'Replace a worn diffuser clip on a compatible closed utility light.', 2180],
          ['Study wall outlet contact check', 'Inspect a study socket and check whether it provides consistent contact.', 2250],
        ],
      },
    ],
  },
  {
    key: 'clearcircuit',
    name: 'Demo Clearcircuit Electrical',
    ownerName: 'Demo Clearcircuit Owner',
    office: 'Satellite Town, Sargodha',
    employeeCount: 19,
    description: 'Lighting fixtures and switch checks for residential and small commercial premises.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Clearcircuit fixture maintenance',
        branches: [
          ['Sargodha', 'Satellite Town', 32.084, 72.692, 1740],
          ['Mianwali', 'Civil Lines', 32.579, 71.533, 1960],
          ['Mandi Bahauddin', 'College Road', 32.587, 73.493, 2090],
        ],
        services: [
          ['Illuminated hallway switch check', 'Inspect the switch face and test whether its locator light works.', 1910],
          ['Ceiling downlight trim alignment', 'Realign a loose trim on a compatible fitting and check its seating.', 2160],
          ['Stair wall sconce diffuser refit', 'Fit a compatible diffuser to an existing enclosed stair light.', 2230],
        ],
      },
    ],
  },
  {
    key: 'nightbeam',
    name: 'Demo Nightbeam Electrical',
    ownerName: 'Demo Nightbeam Owner',
    office: 'Upper Chatter, Muzaffarabad',
    employeeCount: 15,
    description: 'Indoor lamps and exterior lighting checks for homes and small shops in Azad Kashmir.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Nightbeam room and security lights',
        branches: [
          ['Muzaffarabad', 'Upper Chatter', 34.353, 73.475, 1800],
          ['Rawalakot', 'College Road', 33.854, 73.765, 2070],
          ['Bagh', 'Main Bazaar', 33.979, 73.777, 2190],
        ],
        services: [
          ['Garage security lamp aiming', 'Check the bracket and adjust the coverage of a compatible security light.', 2030],
          ['Bedside touch lamp response check', 'Test the touch control and note which settings fail to respond.', 2240],
          ['Shop entry light weather seal inspection', 'Check the visible enclosure seal for cracking or loose seating.', 2340],
        ],
      },
    ],
  },
];
