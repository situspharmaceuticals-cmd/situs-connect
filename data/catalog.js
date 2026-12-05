/**
 * SITUS PHARMA — DEFAULT CATALOG & SAMPLE FIELD DATA
 * Covers all 31 specialities and diverse pharmaceutical forms.
 */

export const DEFAULT_PRODUCTS = [];

export const DEFAULT_DOCTORS = [
  {
    id: 'doc-1',
    name: 'Dr. Arvind Kulkarni',
    qualification: 'MD (Internal Medicine)',
    email: 'dr.arvind@kulkarniclinic.in',
    phone: '+91 98220 11450',
    address: 'Suite 204, Medipoint Polyclinic, Shivaji Nagar, Pune',
    speciality: 'General',
    lat: 18.5308,
    lng: 73.8475
  },
  {
    id: 'doc-2',
    name: 'Dr. Meenakshi Nair',
    qualification: 'MD (DVL) Dermatologist',
    email: 'meenakshi.nair@skinwellness.org',
    phone: '+91 98470 33892',
    address: 'Radiance Skin & Laser Center, MG Road, Kochi',
    speciality: 'Dermatology',
    lat: 9.9699,
    lng: 76.2877
  },
  {
    id: 'doc-3',
    name: 'Dr. Farhan Siddiqui',
    qualification: 'DM (Cardiology)',
    email: 'f.siddiqui@heartcarelucknow.com',
    phone: '+91 94150 77219',
    address: 'Lifeline Heart Institute, Hazratganj, Lucknow',
    speciality: 'Cardiology',
    lat: 26.8467,
    lng: 80.9462
  },
  {
    id: 'doc-4',
    name: 'Dr. Sneha Deshmukh',
    qualification: 'MS (Obs & Gynae)',
    email: 'dr.sneha@caremotherhospital.in',
    phone: '+91 97650 88214',
    address: 'CareMother Multispeciality, Sector 14, Gurugram',
    speciality: 'Gynaecology',
    lat: 28.4744,
    lng: 77.0437
  }
];

export const DEFAULT_CUSTOMERS = [
  {
    id: 'cust-1',
    name: 'Anand Kumar',
    firmName: 'Anand Medical & Pharma Agencies',
    phone: '9876543210',
    city: 'Bengaluru, Karnataka',
    gstin: '29AABCA1234F1Z5',
    active: true,
    createdAt: '2026-11-01'
  },
  {
    id: 'cust-2',
    name: 'Suresh Reddy',
    firmName: 'Sri Sai Pharma Distributors',
    phone: '9845011223',
    city: 'Whitefield, Bengaluru',
    gstin: '29AADCS9876K1Z2',
    active: true,
    createdAt: '2026-11-10'
  }
];

export const DEFAULT_ORDERS = [
  {
    id: 'SP-2026-1041',
    createdAt: '2026-11-28T14:20:00Z',
    status: 'Delivered',
    customerId: 'cust-1',
    customerName: 'Anand Kumar',
    firmName: 'Anand Medical & Pharma Agencies',
    customerPhone: '9876543210',
    note: 'Deliver before 5 PM at warehouse gate 2.',
    items: [
      { productId: 'sp-001', brandName: 'SITUMOX-CV 625', packing: '10*10 Alu-Alu', unitType: 'Box', qty: 10, unitPrice: 158, gst: 12 },
      { productId: 'sp-002', brandName: 'PANTOSIT-DSR', packing: '10*10 Alu-Alu', unitType: 'Box', qty: 15, unitPrice: 98, gst: 12 }
    ]
  },
  {
    id: 'SP-2026-1042',
    createdAt: '2026-11-29T10:45:00Z',
    status: 'Dispatched',
    customerId: 'cust-1',
    customerName: 'Anand Kumar',
    firmName: 'Anand Medical & Pharma Agencies',
    customerPhone: '9876543210',
    note: 'Include 2 sets of Acnesit visual aids.',
    items: [
      { productId: 'sp-007', brandName: 'ACNESIT Face Wash', packing: '100 ml Tube', unitType: 'Box', qty: 4, unitPrice: 168, gst: 18 },
      { productId: 'sp-012', brandName: 'ASTHMASIT Rotacaps', packing: '30 Caps Bottle', unitType: 'Box', qty: 6, unitPrice: 184, gst: 12 }
    ]
  },
  {
    id: 'SP-2026-1043',
    createdAt: '2026-11-30T09:15:00Z',
    status: 'Pending',
    customerId: 'cust-2',
    customerName: 'Suresh Reddy',
    firmName: 'Sri Sai Pharma Distributors',
    customerPhone: '9845011223',
    note: 'Apply 10+2 scheme on Situglim.',
    items: [
      { productId: 'sp-005', brandName: 'SITUGLIM-M2 SR', packing: '10*15 Blister', unitType: 'Box', qty: 10, unitPrice: 136, gst: 5 },
      { productId: 'sp-006', brandName: 'NEUROSIT-PG', packing: '10*10 Alu-Alu', unitType: 'Box', qty: 5, unitPrice: 165, gst: 12 }
    ]
  }
];

export const DEFAULT_VISITS = [
  {
    id: 'vis-1',
    doctorId: 'doc-1',
    doctorName: 'Dr. Arvind Kulkarni',
    date: '2026-11-30',
    time: '09:40',
    visitType: 'Product Detailing',
    products: ['SITUMOX-CV 625', 'PANTOSIT-DSR'],
    location: 'Shivaji Nagar, Pune',
    notes: 'Detailed Pantosit-DSR visual aid; doctor requested 2 sample boxes next week.',
    followUpDate: '2026-12-07'
  },
  {
    id: 'vis-2',
    doctorId: 'doc-2',
    doctorName: 'Dr. Meenakshi Nair',
    date: '2026-11-29',
    time: '16:15',
    visitType: 'Reminder Card',
    products: ['ACNESIT Face Wash', 'SUNSIT SPF-50 Gel'],
    location: 'MG Road, Kochi',
    notes: 'Handed over Situs Pharma printed reminder cards and Acnesit samples.',
    followUpDate: '2026-12-05'
  }
];

export const DEFAULT_USER = {
  name: 'Admin Profile',
  designation: 'Admin',
  territory: 'All Zones',
  division: 'Situs Pharma',
  email: 'admin@situspharma.com',
  phone: '+91 6360985923',
  empId: 'ADMIN',
  avatarUrl: ''
};
