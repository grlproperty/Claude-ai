// The NOCTURNE Circle: the house's community. What it promises is limited to
// what the studio can actually deliver before launch.
export const CIRCLE_INTERESTS = ['clothing', 'handbags', 'footwear', 'accessories', 'forever-house'];
export const INTEREST_LABELS = { clothing: 'Clothing', handbags: 'Handbags', footwear: 'Footwear', accessories: 'Jewellery & accessories', 'forever-house': 'Repair & the Forever House' };
// A real open decision from the brief, put to members. The studio makes the final call.
export const CIRCLE_VOTE = { id: 'nova-colour', question: 'The Nova Trouser: Charcoal or Espresso?', options: ['Charcoal', 'Espresso'], hex: { Charcoal: '#383737', Espresso: '#291A16' } };
export const CIRCLE_COUNTRIES = ['South Africa', 'United Kingdom', 'United States', 'Germany', 'France', 'Italy', 'Netherlands', 'Portugal', 'Spain', 'Nigeria', 'Kenya', 'United Arab Emirates', 'Australia', 'Canada', 'Japan', 'Other'];
export const CLOTHING_SIZES = ['EU32', 'EU34', 'EU36', 'EU38', 'EU40', 'EU42', 'EU44', 'EU46'];
export const SHOE_SIZES = ['35', '36', '37', '38', '39', '40', '41', '42'];
export const memberNo = (n) => `Nº ${String(n).padStart(4, '0')}`;
