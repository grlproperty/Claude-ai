// Policy frameworks. They describe how this site actually behaves today, and
// mark in [brackets] what the business still has to decide. A legal adviser
// must review them before launch; they are not legal advice.

export const LEGAL = {
  privacy: {
    title: 'Privacy notice',
    sections: [
      ['Who we are', 'NOCTURNE is operated by [registered company name, registration number], [registered address], South Africa. Our Information Officer under the Protection of Personal Information Act (POPIA) is [name, contact email]. Where we serve people in the EU or UK, we will also comply with the GDPR / UK GDPR and will appoint a representative there if required.'],
      ['What we collect, and why', `The NOCTURNE Circle (and newsletter): your email address, the consent wording you agreed to and when, your founding member number, and anything you chose to tell us: first name, country, interests, clothing and shoe sizes, and your answers to member votes. We use the optional answers only in aggregate, to decide what to make, in which sizes and in what quantities, so that less is overproduced. Lawful basis: your consent.

Waitlist: your email address and the piece you asked about. Lawful basis: your consent.

Contact form: your name, email, organisation and message. Lawful basis: our legitimate interest in replying to you.

We do not run analytics, advertising pixels or third-party trackers on this site.`],
      ['Who we share it with', 'We use [hosting provider] to run this site and [email provider, once appointed] to send email. They process data on our instructions only. We do not sell personal information. [List any processors outside South Africa and the safeguards for cross-border transfer.]'],
      ['How long we keep it', 'Newsletter and waitlist entries: until you unsubscribe, then deleted within [30] days. Contact messages: [24] months, then deleted unless needed for an ongoing matter.'],
      ['Your rights', 'You can ask to see, correct or delete your information, object to its processing, or withdraw consent at any time, by writing to [privacy email]. You may complain to the Information Regulator of South Africa, or to your local data protection authority.'],
      ['Security', 'Personal information is stored on access-controlled systems, transmitted over HTTPS, and backed up securely. Staff access is limited by role.'],
    ],
  },
  cookies: {
    title: 'Cookies',
    sections: [
      ['What this site uses', 'Public pages set no cookies. The private workspace sets one strictly necessary session cookie (nct_session) when a team member signs in; it is not used for tracking and expires after 12 hours.'],
      ['Consent', 'Because only strictly necessary cookies are used, no consent banner is shown. If analytics or marketing tools are ever added, they will stay off until you agree to them, and this page will be updated first.'],
    ],
  },
  terms: {
    title: 'Terms of use',
    sections: [
      ['This website', 'This site presents NOCTURNE and its collection in development. Product images are concept renders. Descriptions, materials, measurements and prices are preliminary and may change. Nothing on this site is an offer to sell.'],
      ['Intellectual property', 'The NOCTURNE name, emblem, designs, images and text belong to [company name]. You may not reproduce them without written permission. [Trademark registration status to be confirmed.]'],
      ['Waitlists and newsletters', 'Joining a waitlist does not reserve or order a product and asks for no payment.'],
      ['Sales', '[Terms of sale will be published before any product is offered for sale, covering pricing, payment, delivery, returns, consumer rights under the Consumer Protection Act and the Electronic Communications and Transactions Act, and the laws of each country we ship to.]'],
      ['Governing law', '[To be confirmed — South Africa.]'],
    ],
  },
  shipping: {
    title: 'Shipping & returns',
    sections: [
      ['Current status', 'NOCTURNE is not yet selling. No orders are taken and no payments are accepted.'],
      ['Before launch we will publish', `- Countries we ship to, carriers and delivery times.
- Who pays duties and taxes on international orders.
- Return windows, condition requirements and how refunds are made, in line with consumer law in each market.
- How returned pieces are handled — inspected, repaired if needed, and resold rather than destroyed.`],
    ],
  },
};
