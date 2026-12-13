// THE AWAKENING — COLLECTION 001
// Preliminary concepts from the founding brief. Nothing here is a finished
// manufacturing specification: measurements are sample targets, materials are
// intended specifications awaiting sourcing, and no product has been made.

export const COLLECTION = {
  code: '001',
  name: 'The Awakening',
  title: 'THE AWAKENING — COLLECTION 001',
  intro:
    'Thirteen pieces that introduce the NOCTURNE language: sculptural shoulders, interrupted symmetry, ' +
    'fluid drape against architectural structure, and hardware drawn from a four-pointed star. ' +
    'Every piece is designed to be repaired, altered and kept.',
};

export const CATEGORIES = {
  clothing: { label: 'Clothing', order: 1 },
  handbags: { label: 'Handbags', order: 2 },
  footwear: { label: 'Footwear', order: 3 },
  accessories: { label: 'Accessories', order: 4 },
};

// Tests from the brief, by category.
export const TESTS_BY_CATEGORY = {
  clothing: ['Fit', 'Shrinkage', 'Wash performance', 'Seam strength', 'Colourfastness', 'Pilling', 'Shape retention'],
  handbags: ['Handle load', 'Strap attachment strength', 'Seam pull', 'Abrasion', 'Colour transfer', 'Closure cycles', 'Shape retention'],
  footwear: ['Flex testing', 'Grip', 'Fit', 'Heel stability', 'Sole adhesion', 'Wear testing'],
  accessories: ['Material composition', 'Skin-contact safety', 'Fastening durability', 'Surface finishing'],
};

const VEGAN_FOOTWEAR =
  'All uppers, linings, adhesives, reinforcements, finishes, insoles and outsoles to be vegan, verified in writing by each supplier.';

export const PRODUCTS = [
  {
    code: 'N001-CL-001', slug: 'the-sable-top', name: 'The Sable Top', category: 'clothing',
    tagline: 'Asymmetric. Sculptural. Timeless.',
    concept: 'An asymmetric sculptural top with dramatic shoulder construction and fluid draping.',
    description:
      'One shoulder folds outward into a sculpted extension; the other falls away into drape. The body stays close and quiet so the shoulder can speak. Worn with denim or with tailoring, it holds the same silhouette.',
    colour: { name: 'Oxblood', hex: '#692B38' },
    material: '180–220 GSM deadstock, or verified responsibly sourced / recycled cellulosic fabric.',
    features: ['Asymmetric neckline', 'Exaggerated folded shoulder', 'Sculptural shoulder extension', 'Fluid, architectural draping', 'Elegant fitted body', 'Concealed side fastening'],
    construction: ['Front bodice', 'Back bodice', 'Shoulder extension', 'Asymmetric drape panel', 'Reinforced shoulder construction', 'Minimal lining where necessary', 'Repairable concealed fastening'],
    measurements: [['Centre-back length', '57 cm'], ['Chest', '90 cm'], ['Waist', '82 cm'], ['Shoulder', '39 cm'], ['Armhole depth', '21 cm'], ['Neck opening', '18–24 cm (pattern dependent)'], ['Shoulder extension', '12 cm']],
    sizeBasis: 'EU38 / UK10 sample',
    repair: ['Concealed fastening can be replaced without opening the body seams', 'Shoulder support can be re-set or replaced', 'Seam allowances left for alteration'],
    care: 'To be confirmed after wash and shrinkage testing of the final fabric.',
  },
  {
    code: 'N001-CL-002', slug: 'the-mirage-dress', name: 'The Mirage Dress', category: 'clothing',
    tagline: 'Fluid. Elegant. Transformative.',
    concept: 'An elongated, fluid, asymmetric dress with a floating waist drape.',
    description:
      'A long column split by a drape that seems to hover at the waist. The drape adjusts and the shoulder detail detaches, so one dress reads three ways across an evening and across years.',
    colour: { name: 'Aged Ivory', hex: '#D9C9B5' },
    material: '150–190 GSM deadstock, or verified responsibly sourced lyocell / cellulosic fabric.',
    features: ['Sculptural asymmetric silhouette', 'Long flowing skirt', 'Floating waist detail', 'Adjustable draping', 'Removable shoulder detail', 'Minimal but dramatic'],
    construction: ['Front bodice', 'Back bodice', 'Left skirt panel', 'Right skirt panel', 'Waist drape', 'Removable shoulder detail', 'Concealed fastening', 'Minimal lining', 'Adjustable modular drape', 'Alteration-friendly construction'],
    measurements: [['Centre-back length', '138 cm'], ['Chest', '88 cm'], ['Waist', '74 cm'], ['Hip', '98 cm'], ['Shoulder', '38 cm'], ['Skirt sweep', '180 cm'], ['Drape extension', '35 cm']],
    sizeBasis: 'EU38 sample',
    repair: ['Modular drape detaches for cleaning or replacement', 'Shoulder detail is removable and replaceable', 'Generous seam and hem allowances for alteration'],
    care: 'To be confirmed after testing. Lyocell and similar cellulosics typically need gentle care; final label depends on fabric.',
  },
  {
    code: 'N001-CL-003', slug: 'the-eclipse-coat', name: 'The Eclipse Coat', category: 'clothing',
    tagline: 'Bold. Architectural. Iconic.',
    concept: 'A brutalist oversized coat with an exaggerated sculptural collar.',
    description:
      'Outerwear as architecture: a collar that stands like a wall, shoulders that hold their line, and an asymmetric closure that refuses the centre. Branding stays almost invisible; the silhouette does the work.',
    colour: { name: 'Obsidian', hex: '#171717' },
    material: '350–450 GSM deadstock heavyweight cotton, or verified recycled textile.',
    features: ['Oversized architectural shape', 'Dramatic collar', 'Asymmetric closure', 'Structured shoulders', 'Minimal visible branding'],
    construction: ['Removable collar supports where practical', 'Reinforced shoulders', 'Replaceable buttons and fastenings', 'Optional partial lining', 'Durable seams', 'Repairable construction'],
    measurements: [['Centre-back length', '118 cm'], ['Chest', '116 cm'], ['Shoulder', '48 cm'], ['Sleeve', '63 cm'], ['Collar height', '16 cm'], ['Waist', '112 cm'], ['Front opening', 'approx. 30 cm (subject to closure design)']],
    sizeBasis: 'EU38 sample',
    repair: ['Collar supports removable and replaceable', 'Buttons and fastenings replaceable', 'Partial lining can be replaced independently'],
    care: 'To be confirmed after testing of the final cloth.',
  },
  {
    code: 'N001-CL-004', slug: 'the-nova-trouser', name: 'The Nova Trouser', category: 'clothing',
    tagline: 'Structured. Versatile. Defined.',
    concept: 'An architectural wide-leg trouser with an interrupted asymmetric waistband.',
    description:
      'Deep pleats release into a wide, moving leg. The waistband breaks off-centre and a side panel can be removed, changing the line of the trouser without changing the trouser.',
    colour: { name: 'Charcoal or Espresso', hex: '#383737', altHex: '#291A16', decision: 'Final colour not yet chosen: Charcoal #383737 or Espresso #291A16.' },
    material: '250–320 GSM deadstock suiting, recycled cotton or hemp blend.',
    features: ['Wide-leg silhouette', 'Deep front pleats', 'Asymmetric waistband', 'Removable side panel', 'Sculptural drape', 'Elegant tailoring'],
    construction: ['Adjustable waist tab', 'Replaceable side-panel fasteners', 'Reinforced seams', 'Extra hem allowance', 'Repairable fastening', 'Alteration-friendly construction'],
    measurements: [['Waist', '74 cm'], ['Hip', '98 cm'], ['Outside leg', '110 cm'], ['Inside leg', '80 cm'], ['Front rise', '30 cm'], ['Back rise', '40 cm'], ['Leg opening', '64 cm']],
    sizeBasis: 'EU38 sample',
    repair: ['Extra hem allowance for lengthening', 'Side-panel fasteners replaceable', 'Waist adjustable by tab'],
    care: 'To be confirmed after testing.',
  },
  {
    code: 'N001-CL-005', slug: 'the-fracture-jacket', name: 'The Fracture Jacket', category: 'clothing',
    tagline: 'Deconstructed. Rebel. Unique.',
    concept: 'A cropped deconstructed jacket with deliberately interrupted proportions.',
    description:
      'Two different sleeves, a hem that breaks, a collar split in two. The construction is left visible on purpose — seams as drawing — with a black-cherry panel hidden inside.',
    colour: { name: 'Obsidian with Black Cherry interior', hex: '#171717', altHex: '#451D2B' },
    material: 'Deadstock heavyweight cotton, recycled canvas, or verified technical textiles.',
    features: ['One exaggerated sleeve', 'One more fitted sleeve', 'Broken asymmetric hem', 'Split sculptural collar', 'Visible construction details'],
    construction: ['Reinforced seam intersections', 'Durable construction', 'Replaceable closure', 'Intentional visible seam detailing', 'Modular panels where practical'],
    measurements: [['Body length', '48 cm'], ['Shoulder', '52 cm'], ['Chest', '112 cm'], ['Sleeves', 'Intentionally asymmetric — to be developed through technical drawings and fitting']],
    sizeBasis: 'Initial sample targets',
    repair: ['Closure replaceable', 'Modular panels can be swapped where practical'],
    care: 'To be confirmed after testing.',
  },
  {
    code: 'N001-BA-001', slug: 'the-eclipse-bag', name: 'The Eclipse Bag', category: 'handbags',
    tagline: 'Sculptural. Iconic. Timeless.',
    concept: 'A sculptural crescent-shaped handbag.',
    description:
      'A crescent held by a twisted handle, its front panel folding over itself like a closing eye. Every part that wears — clasp, strap, base, zip — is designed to come off and be replaced.',
    colour: { name: 'Oxblood', hex: '#692B38' },
    material: 'Reclaimed or recycled textile outer; recycled textile support board; deadstock or recycled lining.',
    features: ['Curved crescent silhouette', 'Twisted handle', 'Overlapping front panel', 'Distinctive replaceable clasp', 'Removable internal pouch', 'Detachable adjustable strap', 'Structured base'],
    construction: ['Reclaimed or recycled textile outer', 'Recycled textile support board', 'Deadstock or recycled lining', 'Recycled thread', 'Recycled-content metal hardware', 'Replaceable zipper', 'Recycled webbing strap', 'Replaceable base reinforcement'],
    measurements: [['Width', '32 cm'], ['Height', '21 cm'], ['Depth', '11 cm'], ['Handle drop', '13 cm'], ['Strap', '95–115 cm adjustable']],
    sizeBasis: 'Target dimensions',
    repair: ['Clasp, zip and strap replaceable', 'Base reinforcement replaceable', 'Internal pouch removable'],
    care: 'To be confirmed once the outer material is chosen.',
  },
  {
    code: 'N001-BA-002', slug: 'the-orbit-bag', name: 'The Orbit Bag', category: 'handbags',
    tagline: 'Fluid. Modern. Distinctive.',
    concept: 'A geometric folded shoulder bag.',
    description:
      'Three planes folded into one object. A hidden structure keeps the geometry crisp; the strap and inner pouch are replaceable, so the shape outlives its wear.',
    colour: { name: 'Aged Ivory', hex: '#D9C9B5' },
    material: 'To be specified. Same material hierarchy as the Eclipse Bag.',
    features: ['Architectural folded front', 'Geometric body', 'Three primary outer panels', 'Hidden structural support', 'Replaceable strap', 'Removable internal pouch'],
    construction: ['Three primary outer panels', 'Hidden structural support', 'Replaceable strap', 'Removable internal pouch'],
    measurements: [['Width', '29 cm'], ['Height', '18 cm'], ['Depth', '9 cm']],
    sizeBasis: 'Target dimensions',
    repair: ['Strap replaceable', 'Internal pouch removable'],
    care: 'To be confirmed once the outer material is chosen. Pale colours need colour-transfer testing.',
  },
  {
    code: 'N001-BA-003', slug: 'the-nocturne-bag', name: 'The Nocturne Bag', category: 'handbags',
    tagline: 'Bold. Functional. Unique.',
    concept: 'A gathered sculptural bucket bag.',
    description:
      'A soft, gathered body hung from a sculptural circular handle. The handle detaches and the drawcord adjusts; the base is built to take years of being set down.',
    colour: { name: 'Deep Olive', hex: '#45483A' },
    material: 'To be specified. Same material hierarchy as the Eclipse Bag.',
    features: ['Soft gathered body', 'Sculptural circular handle', 'Adjustable drawcord', 'Removable internal pouch', 'Replaceable or removable handle', 'Durable base construction'],
    construction: ['Gathered body panel', 'Circular handle with detachable fixing', 'Drawcord channel', 'Reinforced base', 'Removable internal pouch'],
    measurements: [['Width', '25 cm'], ['Height', '28 cm'], ['Depth', '15 cm']],
    sizeBasis: 'Target dimensions',
    repair: ['Handle removable and replaceable', 'Drawcord replaceable', 'Base reinforced for repair'],
    care: 'To be confirmed once the outer material is chosen.',
  },
  {
    code: 'N001-FW-001', slug: 'the-astral-pump', name: 'The Astral Pump', category: 'footwear',
    tagline: 'Architectural. Sensual. Avant-garde.',
    concept: 'An elongated pump on a sculptural curved heel.',
    description:
      'An elongated toe and a heel that curves like poured metal. The side profile is the signature. The heel tip, outsole and footbed are all designed to be replaced.',
    colour: { name: 'Oxblood', hex: '#692B38' },
    material: 'Vegan upper and lining, to be specified. ' + VEGAN_FOOTWEAR,
    features: ['Elongated pointed / soft-square toe (decision pending)', 'Sculptural curved heel', 'Elegant upper', 'Distinctive side profile'],
    construction: ['Replaceable footbed', 'Replaceable rubber outsole', 'Vegan upper and lining', 'Verified vegan adhesive', 'Engineered heel support', 'Replaceable heel tip'],
    measurements: [['Heel height', '70 mm (target)']],
    sizeBasis: 'Target',
    repair: ['Heel tip replaceable', 'Outsole replaceable', 'Footbed replaceable'],
    care: 'To be confirmed.',
    engineeringNote: 'The heel requires structural engineering and physical testing before any sample is approved.',
  },
  {
    code: 'N001-FW-002', slug: 'the-void-mule', name: 'The Void Mule', category: 'footwear',
    tagline: 'Minimal. Striking. Effortless.',
    concept: 'A square-toe mule with an asymmetric upper and a negative-space heel.',
    description:
      'A square toe, an upper cut off-balance, and a heel shaped around the space it leaves empty. Minimal until it turns.',
    colour: { name: 'Obsidian', hex: '#171717' },
    material: 'Vegan upper and lining, to be specified. ' + VEGAN_FOOTWEAR,
    features: ['Square toe', 'Asymmetric upper', 'Sculptural negative-space heel', 'Minimalist silhouette'],
    construction: ['Replaceable outsole', 'Replaceable heel tip', 'Durable upper attachment', 'Vegan lining and adhesive', 'Replaceable footbed'],
    measurements: [['Heel height', '50 mm (target)']],
    sizeBasis: 'Target',
    repair: ['Outsole replaceable', 'Heel tip replaceable', 'Footbed replaceable'],
    care: 'To be confirmed.',
    engineeringNote: 'A negative-space heel needs structural testing for stability and load.',
  },
  {
    code: 'N001-FW-003', slug: 'the-lumen-boot', name: 'The Lumen Boot', category: 'footwear',
    tagline: 'Futuristic. Elegant. Powerful.',
    concept: 'A knee-high boot with a sculptural asymmetric shaft opening.',
    description:
      'A long, clean line to the knee, cut at the top on a slant, set on an architectural heel. The zip, sole and heel components are all repairable.',
    colour: { name: 'Aged Ivory', hex: '#D9C9B5' },
    material: 'Vegan upper and lining, to be specified. ' + VEGAN_FOOTWEAR,
    features: ['Knee-high boot', 'Sculptural asymmetric shaft opening', 'Elegant elongated silhouette', 'Architectural heel'],
    construction: ['Repairable zip', 'Replaceable sole', 'Replaceable heel components', 'Vegan upper and lining', 'Durable footbed', 'Reinforced shaft structure'],
    measurements: [['Shaft height', '39–42 cm'], ['Heel height', '60 mm']],
    sizeBasis: 'Target',
    repair: ['Zip repairable', 'Sole replaceable', 'Heel components replaceable'],
    care: 'To be confirmed. Pale uppers need colour-transfer and soiling tests.',
  },
  {
    code: 'N001-AC-001', slug: 'the-orbit-ear-cuff', name: 'The Orbit Ear Cuff', category: 'accessories',
    tagline: 'Sculptural. Sharp. Iconic.',
    concept: 'A sculptural crescent ear cuff.',
    description:
      'A crescent that twists as it wraps the ear, finished smooth enough to forget you are wearing it. No piercing required.',
    colour: { name: 'Weathered Silver', hex: '#AAA9A5' },
    material: 'Recycled sterling silver 925 — subject to supplier verification of recycled content and composition.',
    features: ['Sculptural crescent', 'Twisted architectural shape', 'Minimal branding', 'Comfortable fit', 'Smooth edges'],
    construction: ['Cast or fabricated form (method to be confirmed with maker)', 'Polished internal surfaces', 'Hallmarking where required'],
    measurements: [['Dimensions', 'To be confirmed from the design model']],
    sizeBasis: 'To be developed',
    repair: ['Re-polishing and re-shaping by the maker'],
    care: 'Store dry; polish with a soft cloth. To be confirmed.',
    engineeringNote: 'Skin-contact safety and nickel-release compliance must be checked for each market.',
  },
  {
    code: 'N001-AC-002', slug: 'the-signal-belt', name: 'The Signal Belt', category: 'accessories',
    tagline: 'Minimal. Defining. Versatile.',
    concept: 'A 40 mm belt with an oversized asymmetric buckle.',
    description:
      'A plain strap and an oversized, off-centre buckle. The buckle detaches; the strap is replaceable. Keep the buckle for life.',
    colour: { name: 'Oxblood strap, silver-tone buckle', hex: '#692B38', altHex: '#AAA9A5' },
    material: 'Reclaimed or recycled textile strap; recycled-content silver-tone hardware — actual composition to be verified.',
    features: ['40 mm strap', 'Oversized asymmetric buckle', 'Detachable buckle', 'Replaceable strap'],
    construction: ['Textile strap with edge finish', 'Detachable buckle fixing', 'Recycled-content hardware'],
    measurements: [['Strap width', '40 mm'], ['Lengths', 'To be defined in the size range']],
    sizeBasis: 'Target',
    repair: ['Strap replaceable', 'Buckle detachable and transferable'],
    care: 'To be confirmed.',
  },
];

export const DEV_STATUSES = [
  'Concept', 'Design development', 'Technical pack in progress', 'Material sourcing', 'Manufacturer sourcing',
  'Sample requested', 'First sample received', 'Fitting and revisions', 'Testing', 'Approved sample',
  'Production preparation', 'Production', 'Quality inspection', 'Ready for launch', 'Available for sale',
];

// The 20 sections every technical pack must contain.
export const TECH_PACK_SECTIONS = [
  'Product name and unique style code', 'Front technical drawing', 'Back technical drawing', 'Side view',
  'Interior views', 'Close-up construction details', 'Measurements and tolerances', 'Bill of Materials (BOM)',
  'Fabric and component specifications', 'Colour references and physical swatches', 'Pattern pieces',
  'Construction and stitch specifications', 'Seam and finishing details', 'Fastening and hardware specifications',
  'Grading specifications', 'Quality-control requirements', 'Testing requirements', 'Packaging requirements',
  'Sustainability documentation', 'Manufacturer costing and production information',
];
