// First enquiries to the four Cape Town research leads, drafted 13 Dec 2026.
// They load into Headquarters as Drafts. Each still needs a recipient address,
// the sender's name and email (left as {{placeholders}} so they cannot be
// submitted unfilled), then owner/admin approval. Nothing is sent automatically.

const FIRST_DROP = `The first pieces we would like to sample are:

- The Sable Top — an asymmetric top with a folded, sculpted shoulder extension, fluid drape and a concealed side fastening. 180–220 GSM cellulosic or deadstock fabric.
- The Mirage Dress — a long asymmetric dress with a detachable waist drape and removable shoulder detail. 150–190 GSM lyocell or deadstock fabric.
- The Nova Trouser — a wide-leg pleated trouser with an off-centre waistband and a removable side panel. 250–320 GSM deadstock suiting, recycled cotton or hemp blend.

We have preliminary measurements for an EU38 / UK10 sample of each. Full technical packs (flats, measurements with tolerances, bill of materials) are being prepared now, and we can share concept images and measurements in the meantime.`;

const ABOUT = `I am writing from NOCTURNE, a new womenswear and accessories house being developed in Cape Town. Our pieces are sculptural and made to last: every garment is designed to be altered and repaired, and we use no animal-derived materials at all — including threads, interfacings, labels and trims. We produce in small, carefully planned runs.`;

const CLOSE = `We are at the development stage, so this message is an enquiry only and not an order. If you are not the right person for new-brand enquiries, we would be grateful to be pointed to the right contact.

Kind regards,
{{sender_name}}
NOCTURNE
{{sender_email}}`;

export const CAPE_TOWN_DRAFTS = [
  {
    manufacturer: 'The Local Designers',
    product: 'N001-CL-001',
    subject: 'Small-run sampling enquiry — NOCTURNE (Cape Town womenswear)',
    body: `Hello,

${ABOUT}

We read that The Local Designers takes on small runs, which many CMTs prefer not to, and that is exactly what we need.

${FIRST_DROP}

Could you let us know:
1. Whether these pieces are within your capabilities. The draping and the structured shoulder on the Sable Top are the most demanding part.
2. Whether you offer pattern making and grading, or work from patterns we supply.
3. Your sampling cost and lead time per style, and how many rounds of revisions are included.
4. Your minimum quantity per style and per colour for a first production run.
5. Whether you can work with fabric we supply (often deadstock).
6. Whether any of the work is passed on to other workshops.

We would also be glad to visit you in Woodstock to see the space and meet the team.

${CLOSE}`,
  },
  {
    manufacturer: 'Studio Candor',
    product: 'N001-CL-001',
    subject: 'Production partner enquiry — NOCTURNE (Cape Town womenswear)',
    body: `Hello,

${ABOUT}

We read about Studio Candor's network of small independent CMTs and its focus on ethical production. That is the kind of partner we are looking for.

${FIRST_DROP}

Could you tell us:
1. How a brand like ours would work with you: do you match us to a workshop in your network and manage production, or do we work with workshops directly?
2. How you assess the workshops in your network — wages, hours, working conditions — and whether we could visit the workshop that would make our pieces. Knowing exactly where each piece is made matters to us; we intend to publish it.
3. Sampling cost and lead time per style, and how many rounds of revisions are included.
4. Minimum quantities per style and per colour.
5. Whether you offer pattern making and grading.
6. Whether you can work with fabric we supply (often deadstock).

We would also be interested in your support programme for emerging designers.

${CLOSE}`,
  },
  {
    manufacturer: 'The Sewing Cafe',
    product: 'N001-CL-002',
    subject: 'Sample making and grading enquiry — NOCTURNE',
    body: `Hello,

${ABOUT}

We understand that The Sewing Cafe offers sample making, grading and CMT, and runs an accredited skills-training centre. We would like the making of our collection to support local skills, so your model interests us.

${FIRST_DROP}

Could you tell us:
1. Whether you could make first samples of these pieces. The Mirage Dress has a long, fluid skirt and a detachable drape, and the Sable Top has a structured folded shoulder.
2. Whether you can grade our patterns across a size range (we expect roughly EU34–EU44), and your cost for grading.
3. Sampling cost and lead time per style, and how many rounds of revisions are included.
4. Minimum quantities per style and per colour for production.
5. Whether you can work with fabric we supply (often deadstock).
6. Whether any of the work is passed on to other workshops.

We would welcome a visit to Masiphumelele if that suits you.

${CLOSE}`,
  },
  {
    manufacturer: 'House of Fashion',
    product: 'N001-CL-004',
    subject: 'Pattern development and sampling enquiry — NOCTURNE',
    body: `Hello,

${ABOUT}

We read about House of Fashion's studio on Loop Street and its aim to revitalise the CMT sector. We are looking for a partner to help turn our designs into production-ready patterns and samples.

${FIRST_DROP}

Could you tell us:
1. Whether you offer pattern development from our design drawings and measurements, and how you price it.
2. Whether you make first samples and fittings in-house, and your cost and lead time per style.
3. How many rounds of revisions are included.
4. Whether you produce small runs after sampling, and your minimum quantity per style and per colour; or whether you pass production on to CMT partners, and if so, which ones.
5. Whether you can work with fabric we supply (often deadstock).

We would be glad to visit the studio.

${CLOSE}`,
  },
];
