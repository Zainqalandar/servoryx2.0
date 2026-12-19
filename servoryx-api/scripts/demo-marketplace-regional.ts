import type { MarketplaceCompany } from './demo-marketplace-data';

export const regionalMarketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'safeguard',
    name: 'Demo Safeguard Home Works',
    ownerName: 'Demo Safeguard Owner',
    office: 'G-13, Islamabad',
    employeeCount: 19,
    description: 'Home fixture, drainage and electrical maintenance for apartments and small offices.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Safeguard fixtures and drainage',
        branches: [
          ['Islamabad', 'G-13', 33.648, 72.966, 1400],
          ['Rawalpindi', 'Westridge', 33.607, 73.034, 1580],
        ],
        services: [
          ['Basin overflow channel cleaning', 'Clear reachable debris from the basin overflow, then check the secondary drain path.', 1550],
          ['Water filter inlet connector replacement', 'Check the accessible inlet fitting and fit a compatible connector if the existing one is leaking.', 1850],
          ['Kitchen sink basket seal fitting', 'Replace the faulty seal around an accessible basket strainer and check the joint for drips.', 1720],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Safeguard lighting and wall controls',
        branches: [
          ['Islamabad', 'I-10', 33.65, 73.044, 1750],
          ['Haripur', 'Main Bazaar', 33.996, 72.934, 2050],
        ],
        services: [
          ['Balcony wall light assessment', 'Check the fitting for moisture entry, fixture damage and intermittent operation.', 2000],
          ['Porch timer switch check', 'Test the existing porch timer and check whether it still switches the attached light.', 2230],
          ['Study desk outlet inspection', 'Check the study outlet for loose fit, visible damage or an intermittent connection.', 1450],
        ],
      },
    ],
  },
  {
    key: 'copperleaf',
    name: 'Demo Copperleaf Property Care',
    ownerName: 'Demo Copperleaf Owner',
    office: 'Askari 11, Lahore',
    employeeCount: 23,
    description: 'Care for domestic water supply, kitchens and energy-efficient fittings for homes and neighbourhood shops.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Copperleaf kitchen and supply care',
        branches: [
          ['Lahore', 'Askari 11', 31.461, 74.45, 1600],
          ['Sahiwal', 'Farid Town', 30.677, 73.111, 1800],
        ],
        services: [
          ['Kitchen mixer aerator replacement', 'Check a weak or uneven tap stream and fit a compatible aerator where needed.', 1800],
          ['Outdoor hose bib leak assessment', 'Trace visible drips at the outdoor tap and check the seal and accessible fittings.', 2000],
          ['Laundry sink waste coupling repair', 'Check the accessible waste coupling for seepage and replace the agreed fitting.', 1900],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Copperleaf ventilation and lights',
        branches: [
          ['Lahore', 'Lake City', 31.375, 74.25, 2250],
          ['Kasur', 'Kot Murad Khan', 31.118, 74.45, 1820],
        ],
        services: [
          ['Kitchen hood light fault check', 'Inspect the reachable lamp housing and check why the existing hood light is not working.', 2450],
          ['Bedroom wall sconce fitting', 'Fit a compatible wall light to an existing bedside lighting point.', 1980],
          ['Bathroom fan timer check', 'Check whether the existing extractor timer starts and stops the fan as expected.', 2150],
        ],
      },
    ],
  },
  {
    key: 'deltaworks',
    name: 'Demo Delta Works Services',
    ownerName: 'Demo Delta Owner',
    office: 'Qasimabad, Hyderabad',
    employeeCount: 22,
    description: 'Utility room plumbing and practical common-area electrical maintenance for homes, clinics and retail spaces in Sindh.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Delta Works water fittings',
        branches: [
          ['Hyderabad', 'Qasimabad', 25.395, 68.338, 1950],
          ['Nawabshah', 'Sakrand Road', 26.242, 68.412, 1450],
        ],
        services: [
          ['Overhead tank lid and inlet check', 'Check the lid seating and exposed inlet for wear, loose parts or seepage.', 2240],
          ['Bathroom supply hose washer fitting', 'Check the connections for drips and fit a compatible hose washer.', 1600],
          ['Backyard drain cover replacement', 'Inspect the outdoor drain opening and fit a suitable replacement cover.', 1980],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Delta Works commercial lighting',
        branches: [
          ['Karachi', 'Shah Faisal Colony', 24.89, 67.155, 2050],
          ['Larkana', 'Station Road', 27.561, 68.21, 2350],
        ],
        services: [
          ['Store aisle LED batten inspection', 'Inspect the aisle fitting and check whether a fixture fault is affecting illumination.', 2290],
          ['Workshop bulkhead light replacement', 'Fit a compatible bulkhead light to a suitable existing workshop mounting point.', 2550],
          ['Stair landing two-way switch check', 'Check how both switches control the landing light and identify any faulty control.', 1900],
        ],
      },
    ],
  },
  {
    key: 'cedarvale',
    name: 'Demo Cedarvale Maintenance',
    ownerName: 'Demo Cedarvale Owner',
    office: 'University Town, Peshawar',
    employeeCount: 18,
    description: 'Residential plumbing, fixture repairs and small electrical jobs, with service desks throughout the northern cities.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Cedarvale water and fixtures',
        branches: [
          ['Peshawar', 'University Town', 34.007, 71.512, 1600],
          ['Nowshera', 'Cantt', 34.005, 71.999, 1930],
        ],
        services: [
          ['Shower diverter valve check', 'Check the shower selector and compare flow at the handheld and overhead outlets.', 1800],
          ['Water tank vent screen fitting', 'Inspect the accessible vent fitting and install a suitable protective mesh screen.', 2150],
          ['Bathroom sink mounting seal check', 'Check whether the joint between the basin and wall is allowing water behind the fixture.', 1450],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Cedarvale home electrical',
        branches: [
          ['Peshawar', 'Hayatabad Phase 3', 33.977, 71.443, 1780],
          ['Kohat', 'Cantt', 33.58, 71.445, 2250],
        ],
        services: [
          ['Study room task light replacement', 'Replace a compatible task light at the existing shelf connection.', 1900],
          ['Gate light weather seal inspection', 'Check the outdoor gate light enclosure and its gasket for weather damage.', 2470],
          ['Utility room switch plate repair', 'Inspect a cracked or loose switch cover and replace it with a compatible plate.', 1610],
        ],
      },
    ],
  },
  {
    key: 'pipebrook',
    name: 'Demo Pipebrook Plumbing',
    ownerName: 'Demo Pipebrook Owner',
    office: 'Satellite Town, Sargodha',
    employeeCount: 14,
    description: 'Focused plumbing for residential drainage and water fittings in central Punjab.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Pipebrook home repairs',
        branches: [
          ['Sargodha', 'Satellite Town', 32.075, 72.687, 1750],
          ['Hafizabad', 'Jalalpur Road', 32.067, 73.69, 1350],
          ['Jhang', 'Satellite Town', 31.271, 72.329, 1970],
        ],
        services: [
          ['Sewer cleanout cap inspection', 'Inspect the accessible cleanout cap and threads for damage or seepage.', 1950],
          ['Washbasin pop-up rod adjustment', 'Adjust the visible linkage and check that the stopper opens and closes correctly.', 1500],
          ['Main stop valve spindle leak check', 'Inspect the accessible shut-off spindle and locate the source of any drip.', 2200],
        ],
      },
    ],
  },
  {
    key: 'watercrest',
    name: 'Demo Watercrest Plumbing',
    ownerName: 'Demo Watercrest Owner',
    office: 'Satellite Town, Quetta',
    employeeCount: 15,
    description: 'Plumbing inspections and fitting repairs for residential properties in Balochistan.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Watercrest household maintenance',
        branches: [
          ['Quetta', 'Satellite Town', 30.173, 67.023, 1600],
          ['Sibi', 'Civil Lines', 29.545, 67.875, 1920],
          ['Khuzdar', 'Model Town', 27.818, 66.632, 2050],
        ],
        services: [
          ['Washroom floor trap odor inspection', 'Inspect the removable trap insert and check whether the water seal is intact.', 1790],
          ['Water storage inlet strainer check', 'Check the accessible inlet screen for buildup or damage affecting water flow.', 2130],
          ['Exposed cold water pipe saddle fitting', 'Adjust or fit a compatible support saddle to secure accessible exposed pipework.', 2300],
        ],
      },
    ],
  },
  {
    key: 'basinline',
    name: 'Demo Basinline Plumbing',
    ownerName: 'Demo Basinline Owner',
    office: 'Cantt, Multan',
    employeeCount: 13,
    description: 'Bathroom and kitchen plumbing across southern Punjab, with local rates and diagnostic services.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Basinline kitchens and bathrooms',
        branches: [
          ['Multan', 'Cantt', 30.188, 71.425, 1850],
          ['Lodhran', 'Model Town', 29.545, 71.638, 1450],
          ['Vehari', 'College Road', 30.044, 72.347, 1950],
        ],
        services: [
          ['Utility sink splashback seal check', 'Check the seal behind the utility basin for cracks, movement or signs of water entry.', 2050],
          ['Toilet shutoff valve flow check', 'Compare flow through the toilet supply valve to diagnose slow cistern filling.', 1660],
          ['Kitchen trap slip nut gasket change', 'Fit a compatible gasket at the accessible trap slip joint and test for drips.', 2160],
        ],
      },
    ],
  },
  {
    key: 'brightarc',
    name: 'Demo Brightarc Electrical',
    ownerName: 'Demo Brightarc Owner',
    office: 'People’s Colony No. 1, Faisalabad',
    employeeCount: 17,
    description: 'Small office and household electrical inspections, switch work and lighting maintenance.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Brightarc lights and accessories',
        branches: [
          ['Faisalabad', 'People’s Colony No. 1', 31.401, 73.115, 1750],
          ['Toba Tek Singh', 'Housing Colony', 30.974, 72.482, 1990],
          ['Sheikhupura', 'Housing Colony', 31.704, 74.0, 1450],
        ],
        services: [
          ['Pendant canopy fitting', 'Secure a compatible canopy on an existing pendant mounting point.', 1930],
          ['Bedside USB outlet condition check', 'Inspect the accessible USB outlet for damaged ports and verify charging operation.', 2170],
          ['Shelf display light replacement', 'Fit a compatible light bar to an existing display shelf connection.', 1650],
        ],
      },
    ],
  },
  {
    key: 'relaypoint',
    name: 'Demo Relaypoint Electrical',
    ownerName: 'Demo Relaypoint Owner',
    office: 'G-15, Islamabad',
    employeeCount: 16,
    description: 'Electrical maintenance for domestic and mixed-use properties in the capital region and nearby cities.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Relaypoint everyday electrical',
        branches: [
          ['Islamabad', 'G-15', 33.634, 72.931, 1790],
          ['Chakwal', 'Bhaun Road', 32.926, 72.856, 2150],
          ['Attock', 'Civil Lines', 33.771, 72.359, 1520],
        ],
        services: [
          ['Outdoor motion light coverage check', 'Check the sensor angle and test whether movement activates the attached light.', 1990],
          ['Distribution enclosure closure check', 'Inspect the cover catch and hinge without exposing energized components.', 2400],
          ['Single rocker switch function check', 'Check whether the existing rocker reliably switches the attached light.', 1700],
        ],
      },
    ],
  },
  {
    key: 'gridlane',
    name: 'Demo Gridlane Electrical',
    ownerName: 'Demo Gridlane Owner',
    office: 'Cantt, Sialkot',
    employeeCount: 18,
    description: 'Lighting and low-complexity electrical maintenance for workshops, retail outlets and homes in northern Punjab.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Gridlane workshop and retail lights',
        branches: [
          ['Sialkot', 'Cantt', 32.509, 74.555, 1970],
          ['Gujrat', 'Bhimber Road', 32.59, 74.105, 2150],
          ['Gujranwala', 'Civil Lines', 32.166, 74.189, 1650],
        ],
        services: [
          ['Workbench overhead light aiming', 'Set the existing workbench lamp angle and check the stability of its mounting.', 2200],
          ['Suspended shop light condition assessment', 'Check the suspended fitting, lens and supports for visible damage or movement.', 2390],
          ['Hallway dimmer dial function check', 'Test the dimmer range and note any flicker or delayed response.', 1860],
        ],
      },
    ],
  },
];
