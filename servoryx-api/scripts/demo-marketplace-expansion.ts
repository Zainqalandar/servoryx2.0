import type { MarketplaceCompany } from './demo-marketplace-data';

export const additionalMarketplaceCompanies: readonly MarketplaceCompany[] = [
  {
    key: 'beacon',
    name: 'Demo Beacon Property Works',
    ownerName: 'Demo Beacon Owner',
    office: 'Gulshan-e-Iqbal, Karachi',
    employeeCount: 21,
    description: 'Beacon maintains apartment plumbing and electrical fittings for homes and small shops. Branch teams cover bathroom fixtures, water tanks, signs and practical lighting repairs.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Beacon bathroom and tank care',
        branches: [
          ['Karachi', 'Gulshan-e-Iqbal', 24.928, 67.095, 1500],
          ['Hyderabad', 'Auto Bahn Road', 25.383, 68.347, 2050],
        ],
        services: [
          ['Washbasin waste seal repair', 'Inspect a dripping waste connection, check the seal and discuss the replacement.', 1750],
          ['Rooftop tank outlet inspection', 'Inspect the accessible outlet fitting and document seepage or movement at the tank wall.', 2300],
          ['Guest bathroom shower hose replacement', 'Check the shower hose and fit a compatible replacement to the existing outlet.', 1450],
          ['Laundry floor drain clearing', 'Clear an accessible laundry drain obstruction and test the flow afterward.', 1700],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Beacon fittings and lighting',
        branches: [
          ['Lahore', 'Garden Town', 31.501, 74.327, 1550],
          ['Islamabad', 'F-8', 33.708, 73.038, 1750],
        ],
        services: [
          ['Vanity light replacement', 'Fit a compatible light on an existing vanity lighting point.', 1800],
          ['Shop sign lighting inspection', 'Inspect an accessible sign light and report the likely fault before quoting repairs.', 2200],
          ['Hallway occupancy sensor check', 'Check the condition and operation of an existing corridor light sensor.', 1950],
          ['Wall fan regulator diagnosis', 'Assess a wall fan that does not respond consistently to its speed control.', 1650],
        ],
      },
    ],
  },
  {
    key: 'atlas',
    name: 'Demo Atlas Utility Care',
    ownerName: 'Demo Atlas Owner',
    office: 'Chaklala Scheme 3, Rawalpindi',
    employeeCount: 17,
    description: 'Atlas provides practical water and electrical maintenance for homes and offices in northern Pakistan, with branch teams for fixture faults, mechanical fittings and lighting.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Atlas water fittings',
        branches: [
          ['Rawalpindi', 'Chaklala Scheme 3', 33.583, 73.104, 1550],
          ['Jhelum', 'Civil Lines', 32.940, 73.733, 1950],
        ],
        services: [
          ['Garden tap backplate replacement', 'Inspect the outdoor connection and fit a compatible tap mounting plate.', 1750],
          ['Kitchen water pressure investigation', 'Compare flow at accessible kitchen fittings to identify a restriction.', 2200],
          ['Toilet flush handle replacement', 'Check the cistern linkage and replace a compatible flush handle.', 1550],
          ['Water supply union leak repair', 'Inspect the exposed threaded union and agree on the repair or replacement required.', 2350],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Atlas indoor electrical maintenance',
        branches: [
          ['Peshawar', 'Saddar', 34.007, 71.544, 1850],
          ['Mardan', 'Sheikh Maltoon Town', 34.183, 72.033, 1900],
        ],
        services: [
          ['Ceiling fan wobble assessment', 'Inspect the mounted fan for movement and report the likely cause.', 2100],
          ['Kitchen cabinet light check', 'Inspect an existing under-cabinet light and accessible connections for a fault.', 2150],
          ['Doorbell chime fault investigation', 'Test the operation of the existing chime and identify where the fault starts.', 1650],
          ['Workshop outlet faceplate replacement', 'Replace an accessible damaged faceplate with a compatible outlet.', 1800],
        ],
      },
    ],
  },
  {
    key: 'indus',
    name: 'Demo Indus Property Services',
    ownerName: 'Demo Indus Owner',
    office: 'Military Road, Sukkur',
    employeeCount: 23,
    description: 'Indus supports shops, clinics and shared buildings with plumbing repairs and electrical maintenance, including utility-room fittings, drains and common-area lights.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Indus utility-room plumbing',
        branches: [
          ['Sukkur', 'Military Road', 27.700, 68.847, 1650],
          ['Bahawalpur', 'Model Town A', 29.396, 71.672, 1750],
        ],
        services: [
          ['Utility basin trap seal replacement', 'Check the basin trap for seepage and fit a compatible seal where required.', 1900],
          ['Water heater inlet seepage check', 'Inspect the accessible cold-water inlet for a visible leak and advise on the repair.', 2100],
          ['Washroom bidet spray hose fitting', 'Fit a compatible bidet spray hose and check for seepage at the connections.', 1500],
          ['Courtyard gully drain inspection', 'Inspect the accessible gully and its grate for an obstruction or poor drainage.', 2000],
        ],
      },
      {
        type: 'ELECTRICAL',
        name: 'Indus shared-building electrical',
        branches: [
          ['Hyderabad', 'Saddar', 25.394, 68.371, 1950],
          ['Karachi', 'North Karachi', 24.978, 67.063, 1750],
        ],
        services: [
          ['Building entrance intercom power check', 'Check the accessible power point and report whether the existing intercom is receiving power.', 2300],
          ['Parking bay light fixture inspection', 'Inspect an accessible parking light and note fixture damage or intermittent operation.', 2100],
          ['Wall exhaust fan switch assessment', 'Check a wall exhaust fan control and describe any repair required.', 1850],
          ['Reception desk outlet inspection', 'Inspect an accessible reception outlet for visible damage or intermittent operation.', 1750],
        ],
      },
    ],
  },
  {
    key: 'clearstream',
    name: 'Demo Clearstream Plumbing',
    ownerName: 'Demo Clearstream Owner',
    office: 'People’s Colony, Faisalabad',
    employeeCount: 14,
    description: 'Clearstream specializes in kitchen, bathroom and utility plumbing across central Punjab, with branch teams for leak tracing, fixture maintenance and slow drainage.',
    businesses: [
      {
        type: 'PLUMBING',
        name: 'Clearstream domestic plumbing',
        branches: [
          ['Faisalabad', 'People’s Colony', 31.412, 73.109, 1850],
          ['Sialkot', 'Model Town', 32.502, 74.521, 1450],
          ['Gujrat', 'Shadman Colony', 32.584, 74.087, 2100],
        ],
        services: [
          ['Kitchen pull-out spray hose replacement', 'Inspect a leaking pull-out mixer hose and fit a compatible replacement.', 2200],
          ['Concealed cistern access inspection', 'Open the accessible service panel and inspect the cistern for a running-water fault.', 1750],
          ['Washing machine standpipe clearing', 'Check and clear an accessible washing-machine standpipe, then test drainage.', 2450],
          ['Exposed copper supply contamination check', 'Inspect visible deposits and signs of seepage on an exposed copper connection.', 1800],
        ],
      },
    ],
  },
  {
    key: 'voltline',
    name: 'Demo Voltline Electrical',
    ownerName: 'Demo Voltline Owner',
    office: 'Cavalry Ground, Lahore',
    employeeCount: 16,
    description: 'Voltline offers residential and small-office electrical checks, with branch-specific pricing for lighting controls, extractor fixtures and accessory replacements.',
    businesses: [
      {
        type: 'ELECTRICAL',
        name: 'Voltline fixtures and controls',
        branches: [
          ['Lahore', 'Cavalry Ground', 31.494, 74.365, 1800],
          ['Islamabad', 'G-10', 33.683, 73.008, 2000],
          ['Quetta', 'Samungli Road', 30.213, 66.980, 1400],
        ],
        services: [
          ['Outdoor dusk sensor inspection', 'Check the existing sensor housing and test whether it controls the attached outdoor light.', 2150],
          ['Bathroom extractor fan assessment', 'Inspect a noisy or stopped extractor fan and explain the available repair options.', 2350],
          ['Two-gang light switch replacement', 'Fit a compatible pair of switches to an existing wall plate location.', 1650],
          ['LED mirror light driver diagnosis', 'Inspect the mirror light and check whether its accessible driver is causing intermittent operation.', 1950],
        ],
      },
    ],
  },
];
