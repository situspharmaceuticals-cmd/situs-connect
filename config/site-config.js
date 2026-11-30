/**
 * SITUS PHARMA — CENTRAL APPLICATION CONFIGURATION
 * ------------------------------------------------
 * Edit this file directly in GitHub before deploying to Hostinger,
 * OR customize everything visually inside the app via Profile -> Customize App
 * and click "Export site-config.js" to update this file.
 */

export const DEFAULT_SITE_CONFIG = {
  brand: {
    appName: 'Situs Pharmaceuticals',
    shortCode: 'SP',
    tagline: 'Trusted Formulations. Clinical Precision Across India.',
    watermarkText: 'Situs Pharmaceuticals',
    currency: '₹',
    gstDefault: 5,
    logoUrl: './assets/logo.jpg', // User official circular Situs logo
    certificateIssuer: 'Situs Pharmaceuticals',
    certificateSignatory: 'Dr. Vikramaditya Sen',
    certificateSignatoryTitle: 'Managing Director, Situs Pharmaceuticals'
  },

  auth: {
    adminPhones: ['6360985923'],
    stayLoggedInForever: true
  },

  supabase: {
    url: 'https://wywfnpryahvcxfozxazx.supabase.co',
    anonKey: 'sb_publishable_RUHqLdI1Uk0jJRxUVLE6Ow_XHffzavl'
  },

  theme: {
    primaryColor: '#0D47A1',
    primaryLight: '#1565C0',
    primaryDark: '#082E6B',
    pageBg: '#F4F6F9',
    cardBg: '#FFFFFF',
    orangeAccent: '#FF5722',
    redBadge: '#E53935',
    greenSuccess: '#2E7D32',
    greenBadge: '#4CAF50',
    softBlue: '#E3F2FD',
    bgPattern: '',
    borderRadius: 14,
    fontFamily: "'Inter', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  },

  header: {
    greetingText: 'Welcome Back,',
    searchPlaceholder: 'Search products, molecules, brand...'
  },

  showCustomerBanners: false,

  navigation: [
    { id: 'home', label: 'Home', icon: 'home', visible: true },
    { id: 'products', label: 'Products', icon: 'box', visible: true },
    { id: 'orders', label: 'Orders', icon: 'document', visible: true },
    { id: 'visuals', label: 'Visuals', icon: 'presentation', visible: true }
  ],

  services: [
    { id: 'certificates', label: 'Certificates', icon: 'award', color: '#DB2777', bg: '#FCE7F3', enabled: true },
    { id: 'reminder-cards', label: 'Reminder Cards', icon: 'cards', color: '#D97706', bg: '#FEF3C7', enabled: true },
    { id: 'doctors', label: 'Customers', icon: 'stethoscope', color: '#16A34A', bg: '#DCFCE7', enabled: true },
    { id: 'visiting-card', label: 'Visiting Card', icon: 'idCard', color: '#0D9488', bg: '#CCFBF1', enabled: true },
    { id: 'visits', label: 'Visits', icon: 'mapPin', color: '#7C3AED', bg: '#EDE9FE', enabled: true },
    { id: 'announcements', label: 'Announcements', icon: 'megaphone', color: '#EA580C', bg: '#FFEDD5', enabled: true }
  ],

  heroBanners: [
    {
      id: 'banner-1',
      badge: 'WHO-GMP & ISO 9001:2015',
      title: 'Situs Pharma — Partner in Clinical Excellence',
      subtitle: '350+ DCGI-approved molecules across 31 therapeutic specialities with same-day B2B dispatch.',
      ctaText: 'Explore Catalog',
      ctaTab: 'products',
      phone: '+91 98110 42080',
      gradientStart: '#0D47A1',
      gradientEnd: '#1976D2',
      imageUrl: ''
    },
    {
      id: 'banner-2',
      badge: 'SPECIAL MONSOON SCHEME',
      title: 'Flat 10+2 Bonus on Critical & Derma Range',
      subtitle: 'Exclusive stockist & franchise margin slabs active this month across Situs Derma & Critical Care.',
      ctaText: 'View Special Offers',
      ctaTab: 'orders:offers',
      phone: '+91 98110 42080',
      gradientStart: '#1565C0',
      gradientEnd: '#00897B',
      imageUrl: ''
    },
    {
      id: 'banner-3',
      badge: 'DIGITAL FIELD FORCE',
      title: 'Instant Visual Aids & A4 Reminder Cards',
      subtitle: 'Detail products cleanly on tablets and generate Situs Pharma branded PDF reminder sheets in seconds.',
      ctaText: 'Launch Visuals',
      ctaTab: 'visuals',
      phone: '+91 98110 42080',
      gradientStart: '#082E6B',
      gradientEnd: '#283593',
      imageUrl: ''
    }
  ],

  divisions: [
    'Situs Pharma',
    'Biophar',
    'Eita Life'
  ],

  specialities: [
    { name: 'Acne-Care', icon: 'droplet', color: '#EC4899', bg: '#FCE7F3' },
    { name: 'Anti-allergic', icon: 'shield', color: '#0284C7', bg: '#E0F2FE' },
    { name: 'Anti-rash', icon: 'sparkles', color: '#F97316', bg: '#FFEDD5' },
    { name: 'Antibiotic', icon: 'pill', color: '#DC2626', bg: '#FEE2E2' },
    { name: 'Antifungal', icon: 'microbe', color: '#9333EA', bg: '#F3E8FF' },
    { name: 'Antiparasitics', icon: 'bug', color: '#65A30D', bg: '#ECFCCB' },
    { name: 'Antiviral', icon: 'virus', color: '#0D9488', bg: '#CCFBF1' },
    { name: 'Asthma', icon: 'lungs', color: '#2563EB', bg: '#DBEAFE' },
    { name: 'Ayurvedic', icon: 'leaf', color: '#16A34A', bg: '#DCFCE7' },
    { name: 'Cardiology', icon: 'heart', color: '#E11D48', bg: '#FFE4E6' },
    { name: 'Cosmetic', icon: 'sun', color: '#D97706', bg: '#FEF3C7' },
    { name: 'Critical Care', icon: 'activity', color: '#B91C1C', bg: '#FEE2E2' },
    { name: 'Dental', icon: 'tooth', color: '#0891B2', bg: '#CFFAFE' },
    { name: 'Dermatology', icon: 'layers', color: '#DB2777', bg: '#FCE7F3' },
    { name: 'Diabetic', icon: 'glucose', color: '#0D47A1', bg: '#E3F2FD' },
    { name: 'ENT', icon: 'ear', color: '#7C3AED', bg: '#EDE9FE' },
    { name: 'Endocrinology', icon: 'hormone', color: '#4F46E5', bg: '#E0E7FF' },
    { name: 'Fertility Specialist', icon: 'baby', color: '#E11D48', bg: '#FFE4E6' },
    { name: 'Gastroenterology', icon: 'stomach', color: '#EA580C', bg: '#FFEDD5' },
    { name: 'General', icon: 'cross', color: '#1565C0', bg: '#E3F2FD' },
    { name: 'Gynaecology', icon: 'female', color: '#C026D3', bg: '#FAE8FF' },
    { name: 'Multi-vitamins', icon: 'capsule', color: '#16A34A', bg: '#DCFCE7' },
    { name: 'Nephrology', icon: 'kidney', color: '#0369A1', bg: '#E0F2FE' },
    { name: 'Neurology', icon: 'brain', color: '#6D28D9', bg: '#EDE9FE' },
    { name: 'Oncology', icon: 'ribbon', color: '#9D174D', bg: '#FCE7F3' },
    { name: 'Ophthalmology', icon: 'eye', color: '#0284C7', bg: '#E0F2FE' },
    { name: 'Orthopedics', icon: 'bone', color: '#475569', bg: '#F1F5F9' },
    { name: 'Pediatrics', icon: 'child', color: '#F59E0B', bg: '#FEF3C7' },
    { name: 'Respiratory Range', icon: 'wind', color: '#0D9488', bg: '#CCFBF1' },
    { name: 'Rheumatology', icon: 'joint', color: '#B45309', bg: '#FEF3C7' },
    { name: 'Urology', icon: 'water', color: '#1D4ED8', bg: '#DBEAFE' }
  ],

  productForms: [
    'Ayurvedic', 'Capsule', 'Cream', 'DPI Device', 'Dental Care', 'Drops',
    'Dry Syrup', 'Ear Drops', 'Energy Drink', 'Eye Drops', 'Eye Ointment',
    'Face Wash', 'Gargle', 'Gel', 'Hair Oil', 'Hair Serum', 'Infusion',
    'Inhaler', 'Injection', 'Juice', 'Kit',
    'Lotion/Shampoo/Wash', 'Nasal Spray/Drops', 'Oil', 'Ointment & Spray',
    'Oral Spray/ Drops', 'Pen', 'Pouch', 'Powder', 'Protein Powder',
    'Respules', 'Roll On', 'Rotacaps/ Dry Powder Inhaler', 'Sachets/ Shots',
    'Sanitizer', 'Serum', 'Shampoo', 'Soap', 'Softgel', 'Solution',
    'Spray', 'Suspension', 'Syrup', 'Tablet'
  ],

  manufacturers: [
    'Situs Pharma Formulation Unit-I',
    'Situs BioLabs Pvt. Ltd.',
    'MedCore Pharmaceuticals',
    'Zenith Care Formulations',
    'Apex Neutraceuticals',
    'Vitalis Lifesciences',
    'CureWell Remedies',
    'AuroMed Healthcare'
  ],

  company: {
    overview: 'Situs Pharmaceuticals, headquartered in Kadugodi, Bengaluru, Karnataka, is an Indian pharmaceutical enterprise operating as a trusted supplier, wholesaler, and distributor of generic medicines, precision pharmaceutical formulations, syrups, and clinical medical products. Known for flagship brands including Situkast-L (Montelukast & Levocetirizine), Mefitus-DS / Mefitus-P (Mefenamic Acid & Paracetamol), Sitroxol-BR (Respiratory & Cough Syrup), Sitapraz-D, Sitodox, and multivitamin/lycopene nutritional supplements, Situs Pharmaceuticals empowers pharmacies, stockists, and healthcare partners with dependable quality and timely supply.',
    keyBrands: [
      'Situkast-L (Montelukast & Levocetirizine)',
      'Mefitus-DS / Mefitus-P (Mefenamic Acid & Paracetamol)',
      'Sitroxol-BR (Cough & Respiratory Syrup)',
      'Sitapraz-D (Gastro Capsules)',
      'Sitodox (Antibiotic Tablets & Dry Syrup)',
      'Lycopene & Grape Seed Nutritional Supplements'
    ],
    highlights: [
      { label: 'Headquarters', value: 'Bengaluru' },
      { label: 'Specialities', value: '31' },
      { label: 'Quality Standard', value: 'WHO-GMP' },
      { label: 'Order Dispatch', value: '24 Hrs' }
    ],
    certifications: ['WHO-GMP Certified', 'ISO 9001:2015', 'DCGI Approved', 'Bengaluru Hub'],
    ceo: {
      name: 'Dr. Vikramaditya Sen',
      role: 'Founder & Managing Director',
      quote: 'Every Situs Pharmaceuticals formulation undergoes strict quality verification so clinicians and stockists dispense with absolute confidence.',
      initials: 'VS',
      photoUrl: ''
    },
    contact: {
      phone: '+91 98110 42080',
      email: 'orders@situspharma.com',
      website: 'https://www.situspharma.com',
      address: 'Kadugodi, Bengaluru, Karnataka 560067, India',
      supportHours: 'Mon – Sat, 9:00 AM to 7:00 PM IST'
    },
    payment: {
      upiId: 'situspharma@hdfcbank',
      payeeName: 'Situs Pharmaceuticals B2B',
      bankName: 'HDFC Bank Corporate Banking',
      accountNo: '50200084921044',
      ifsc: 'HDFC0001204',
      customQrUrl: '' // Optional uploaded QR image; if empty, auto-generates live scannable UPI QR!
    }
  },

  testimonials: [
    {
      id: 't1',
      name: 'Dr. Arvind Kulkarni',
      specialty: 'MD (Internal Medicine), Pune',
      initials: 'AK',
      rating: 5,
      quote: 'Situs Pharma’s Pantosit-DSR and Situmox-CV consistently show predictable clinical recovery and spotless Alu-Alu blister packaging.'
    },
    {
      id: 't2',
      name: 'Dr. Meenakshi Nair',
      specialty: 'Consultant Dermatologist, Kochi',
      initials: 'MN',
      rating: 5,
      quote: 'The Acnesit and Dermasit ranges have transformed patient compliance in my clinic. Their visual aids are concise and scientifically accurate.'
    },
    {
      id: 't3',
      name: 'Rajeev Malhotra',
      specialty: 'Regional Super Stockist, Chandigarh',
      initials: 'RM',
      rating: 5,
      quote: 'B2B ordering, GST billing clarity, and 24-hour dispatch tracking make Situs Pharma our most dependable pharma partner.'
    },
    {
      id: 't4',
      name: 'Dr. Farhan Siddiqui',
      specialty: 'Senior Cardiologist, Lucknow',
      initials: 'FS',
      rating: 5,
      quote: 'Consistent potency across Cardiosit-AM and Situglim-M2 batches. Their field team is well-trained and always carries clean reminder cards.'
    }
  ],

  announcements: [
    {
      id: 'ann-1',
      category: 'Launch',
      title: 'New Launch: SITUGLIM-M2 SR & NEUROSIT-PG Capsules',
      date: '2026-11-28',
      unread: true,
      summary: 'Now available for immediate B2B dispatch across all depots with introductory 10+2 launch scheme.',
      body: 'Situs Pharma is proud to introduce SITUGLIM-M2 SR (Glimepiride 2mg + Metformin 500mg SR) and NEUROSIT-PG (Pregabalin 75mg + Methylcobalamin 1500mcg). Both SKUs feature moisture-barrier Alu-Alu strips and special introductory trade margins valid through month-end.'
    },
    {
      id: 'ann-2',
      category: 'Scheme',
      title: 'Q4 Franchise & Stockist Slab Bonuses Live',
      date: '2026-11-24',
      unread: true,
      summary: 'Unlock up to 8% extra credit note on orders above ₹50,000 in Situs Critical Care & Derma.',
      body: 'Orders placed directly through the Situs Pharma B2B App qualify for tiered bonus slabs. Check the Special Offers tab under Orders to download the complete Q4 promotional slab flyer.'
    },
    {
      id: 'ann-3',
      category: 'Policy',
      title: 'Updated Cold-Chain & Express Dispatch Guidelines',
      date: '2026-11-18',
      unread: false,
      summary: 'All injectable and ophthalmic orders placed before 4:00 PM dispatch same day via temperature-monitored courier.',
      body: 'Our upgraded Gurugram and Baddi logistics hubs ensure same-day dispatch with real-time LR tracking updates directly inside your Orders screen.'
    }
  ],

  priceLists: [
    {
      id: 'pl-master-2026',
      title: 'Situs Pharma Master B2B Price List — Q4 2026',
      division: 'All Divisions',
      updatedAt: '2026-11-25',
      pages: 4,
      sizeLabel: 'Auto-Generated PDF',
      isGeneratedMaster: true
    },
    {
      id: 'pl-derma-2026',
      title: 'Eita Life Division Net Rate Card',
      division: 'Eita Life',
      updatedAt: '2026-11-20',
      pages: 2,
      sizeLabel: 'Auto-Generated PDF',
      isGeneratedMaster: true,
      filterDivision: 'Eita Life'
    },
    {
      id: 'pl-critical-2026',
      title: 'Biophar Division Net Rate List',
      division: 'Biophar',
      updatedAt: '2026-11-15',
      pages: 2,
      sizeLabel: 'Auto-Generated PDF',
      isGeneratedMaster: true,
      filterDivision: 'Biophar'
    }
  ],

  specialOffers: [
    {
      id: 'off-monsoon-102',
      title: '10+2 Bonus Scheme — Respiratory & Antibiotic Range',
      badge: '10 + 2 FREE',
      validTill: '2026-12-31',
      description: 'Buy 10 Boxes of SITUMOX-CV 625, AZISIT-500, or ASTHMASIT Rotacaps and get 2 Boxes free on the same invoice.',
      highlightProducts: ['SITUMOX-CV 625', 'AZISIT-500', 'ASTHMASIT Rotacaps']
    },
    {
      id: 'off-derma-15',
      title: 'Derma & Acne-Care Launch Bonanza (Flat 15% Extra)',
      badge: 'FLAT 15% OFF',
      validTill: '2026-12-20',
      description: 'Flat 15% additional PTR discount on all orders including ACNESIT Face Wash, DERMASIT-KT Cream, and SUNSIT Gel.',
      highlightProducts: ['ACNESIT Face Wash', 'DERMASIT-KT Cream', 'SUNSIT SPF-50 Gel']
    },
    {
      id: 'off-volume-slab',
      title: 'Monthly Volume Turnover Rebate (Up to 8% Credit Note)',
      badge: 'UP TO 8% CN',
      validTill: '2026-12-31',
      description: 'Orders totaling ₹50,000+ receive 5% instant credit note; ₹1,00,000+ receive 8% credit note + complimentary Visual Aid Kits.',
      highlightProducts: ['All Situs Pharma SKUs']
    }
  ]
};
