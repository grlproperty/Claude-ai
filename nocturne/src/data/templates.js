// Supplier communication templates. Placeholders in {{double braces}} are
// filled from the manufacturer and product records; anything left unfilled is
// flagged in the editor so nothing goes out half-written. Templates never send
// themselves: every enquiry needs an owner/admin approval first.

const SIGN = `\n\nKind regards,\n{{sender_name}}\nNOCTURNE\n{{sender_email}}`;

const CATEGORY_PARAGRAPH = {
  clothing: 'The piece is cut-and-sew womenswear with sculptural draping and reinforced construction. We work with deadstock, recycled and verified responsibly produced fabrics, and every garment is designed to be altered and repaired.',
  handbags: 'The piece is a structured handbag built without any animal-derived material, including adhesives, edge paints and linings. Clasps, straps, zips and base reinforcements are designed to be replaceable.',
  footwear: 'The piece is women\'s footwear built entirely without animal-derived materials — uppers, linings, adhesives, reinforcements, finishes, insoles and outsoles. Heel tips, outsoles and footbeds must be replaceable, and the sculptural heel will need structural engineering and testing.',
  accessories: 'The piece is a small accessory where material composition, finish and skin-contact safety matter as much as form.',
};
export const categoryParagraph = (c) => CATEGORY_PARAGRAPH[c] ?? '';

export const TEMPLATES = [
  {
    key: 'initial', label: 'Initial manufacturer enquiry',
    subject: 'NOCTURNE — introductory enquiry ({{category_label}})',
    body: `Dear {{contact_name}},

I am writing from NOCTURNE, a new luxury fashion house being developed in South Africa. We are preparing our first collection and are looking for a manufacturing partner for {{category_label_lower}}.

{{category_paragraph}}

Could you tell us:
1. Whether this type of product is within your capabilities.
2. Your minimum order quantities per style and per colour.
3. Your sampling process, indicative sampling cost and lead time.
4. Whether you can work with customer-supplied (including deadstock) materials.
5. Any certifications your facility currently holds, and their scope.
6. Whether any part of production is subcontracted.

We are at the development stage and are not placing an order with this message. If there is a better contact for new-brand enquiries, we would be grateful to be pointed to them.` + SIGN,
  },
  {
    key: 'sampling', label: 'Sampling enquiry',
    subject: 'NOCTURNE — sampling request: {{product_name}} ({{style_code}})',
    body: `Dear {{contact_name}},

Thank you for your earlier reply. We would like to discuss a first sample of {{product_name}} (style {{style_code}}).

{{product_concept}}

Target size: {{size_basis}}.
Intended material: {{product_material}}

Please let us know the sampling cost, what you need from us (technical pack, patterns, physical materials), the expected lead time, and how many revision rounds are included. This is a request for a quotation only; we will confirm any sample order separately in writing.` + SIGN,
  },
  {
    key: 'techpack', label: 'Technical pack submission',
    subject: 'NOCTURNE — technical pack for {{product_name}} ({{style_code}})',
    body: `Dear {{contact_name}},

Please find attached the technical pack for {{product_name}} (style {{style_code}}). It contains flats, measurements with tolerances, the bill of materials, construction and finishing details, and our quality and testing requirements.

Please review it and tell us:
- Anything unclear, missing or impractical to produce.
- Suggested construction changes that would improve durability or repairability.
- A sampling quotation and lead time based on this pack.

The attached documents are confidential and shared for quotation only.` + SIGN,
  },
  {
    key: 'moq', label: 'MOQ negotiation',
    subject: 'NOCTURNE — minimum order quantities for {{product_name}}',
    body: `Dear {{contact_name}},

Thank you for your quotation. NOCTURNE produces in small, carefully planned runs so that we never overproduce or destroy unsold stock.

Would you consider a lower minimum for our first run — for example by combining colours, sharing materials across styles, or accepting a per-unit surcharge for a smaller quantity? We would value an honest view of the smallest run that is workable for you.` + SIGN,
  },
  {
    key: 'pricing', label: 'Pricing negotiation',
    subject: 'NOCTURNE — pricing for {{product_name}} ({{style_code}})',
    body: `Dear {{contact_name}},

Thank you for the pricing on {{product_name}}. Before we confirm, could you share a breakdown between materials, trims, labour and overheads?

We are not looking to reduce workers' wages or compromise on construction. We are looking for where design or material changes on our side could bring the cost down.` + SIGN,
  },
  {
    key: 'materials', label: 'Material sourcing enquiry',
    subject: 'NOCTURNE — material enquiry',
    body: `Dear {{contact_name}},

NOCTURNE is sourcing materials for our first collection. We are interested in {{product_material}}

Could you send:
- Current product specifications (weight, width, composition including any coating or backing).
- Written confirmation of vegan status, covering finishes and processing aids.
- Available certifications and their certificate numbers and scope.
- Durability data (abrasion, tear, colourfastness) where available.
- Minimum order, price per metre or unit, and lead time.
- Physical swatches, if possible.` + SIGN,
  },
  {
    key: 'certification', label: 'Certification request',
    subject: 'NOCTURNE — certification documentation request',
    body: `Dear {{contact_name}},

As part of our supplier verification, could you send copies of your current certificates (for example GOTS, GRS, OEKO-TEX STANDARD 100 or STeP, ZDHC, ISO 14001, FSC as relevant), including:
- Certificate number and issuing body.
- Expiry date.
- The exact scope: which facility, process and products are covered.
- Transaction certificates, where the standard uses them.

We only describe a certification publicly once we hold documentation showing it covers the specific product or process.` + SIGN,
  },
  {
    key: 'vegan', label: 'Vegan verification request',
    subject: 'NOCTURNE — vegan material verification',
    body: `Dear {{contact_name}},

NOCTURNE uses no animal-derived materials at any stage. Could you confirm in writing, for the materials and components you would supply us, that none of the following are used: leather, suede, fur, wool, cashmere, mohair, silk, down, feathers, horn, shell, mother-of-pearl, beeswax, animal-derived glues, or animal-derived dyes, finishes, sizing or processing aids?

If any component is uncertain (for example an adhesive or coating from a sub-supplier), please name it so we can verify it directly.` + SIGN,
  },
  {
    key: 'ethics', label: 'Ethical manufacturing questionnaire',
    subject: 'NOCTURNE — supplier questionnaire',
    body: `Dear {{contact_name}},

Before we work with any manufacturer, we ask them to complete a short questionnaire and to review our Supplier Code of Conduct (attached).

1. How are wages set, and how do they compare with the legal minimum and a living wage in your region?
2. What are normal and maximum weekly working hours, and how is overtime handled and paid?
3. How do workers raise grievances, and is there worker representation?
4. Do you subcontract any process? If so, which and to whom?
5. Which social audits have you had in the last three years, and can you share the reports and corrective-action plans?
6. How do you manage chemicals and wastewater?
7. Do you track energy and water use?
8. How is fabric waste handled?

Honest answers, including where you are still improving, are more useful to us than perfect ones.` + SIGN,
  },
  {
    key: 'production-agreement', label: 'Production agreement (heads of terms)',
    subject: 'NOCTURNE — proposed production terms for {{product_name}}',
    body: `Dear {{contact_name}},

Following sample approval, we would like to agree the main terms for a first production run. This outline is for discussion only; nothing is binding until both parties sign a final agreement reviewed by our legal adviser.

- Style: {{product_name}} ({{style_code}}), approved sample reference: [to complete]
- Quantity and size breakdown: [to complete]
- Unit price and currency: [to complete]
- Materials: supplied by [NOCTURNE / manufacturer]
- Delivery date and terms (Incoterm): [to complete]
- Payment terms: [to complete]
- Quality standard: the approved sample and technical pack
- Inspection: pre-shipment inspection by NOCTURNE or a nominated inspector
- Subcontracting: not permitted without written approval
- Code of Conduct: applies in full
- Intellectual property: designs, patterns and tech packs remain NOCTURNE property and may not be reproduced
- Surplus materials: returned to NOCTURNE or agreed for reuse; never destroyed` + SIGN,
  },
  {
    key: 'qc-agreement', label: 'Quality-control agreement',
    subject: 'NOCTURNE — quality-control requirements for {{product_name}}',
    body: `Dear {{contact_name}},

Please find our quality-control requirements for {{product_name}} ({{style_code}}).

- Measurements within the tolerances in the technical pack.
- Inline inspection during production, and a final inspection before packing.
- Defect classification (critical / major / minor) and the acceptable quality level we will agree.
- Required test reports: {{tests}}.
- Packing to our packaging specification, without single-use plastic unless agreed.

Please confirm your inspection process and who is responsible on your side.` + SIGN,
  },
];

export function fillTemplate(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k) => (vars[k] != null && vars[k] !== '' ? String(vars[k]) : m));
}
export const unfilled = (text) => [...new Set([...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];
