import React from 'react';
import LegalPage, { CONTACT_EMAIL, type LegalSection } from './LegalPage';

const SECTIONS: LegalSection[] = [
  {
    id: 'using',
    heading: 'Using the site',
    body: [
      'Mandala Codes is an editorial site about mandala art and the Universal Language Oracle. You are welcome to read it, open the cards and use the tools for your own reflection.',
      'Please do not try to break the site, overload it, or use it to collect other people’s information.',
    ],
  },
  {
    id: 'oracle',
    heading: 'The oracle is for reflection',
    body: ['Readings, charts and card texts are for contemplation and inspiration. They are not medical, legal, financial or psychological advice, and they do not predict the future. Decisions remain yours.'],
  },
  {
    id: 'accounts',
    heading: 'Accounts',
    body: [
      'An account is optional. Keep your sign-in details to yourself and give us a real email address you can reach. You can stop using your account at any time, and you can ask us to delete it.',
      'We may close an account that is used to harm the site or other people.',
    ],
  },
  {
    id: 'wall',
    heading: 'The intention wall',
    body: [
      'What you leave on the wall is public and appears at once. You are responsible for your words, and you confirm they are yours to share.',
      'Please keep to kind, honest intentions. No links, no advertising, nothing hateful or unlawful. Adrian may hide or remove any entry.',
    ],
  },
  {
    id: 'content',
    heading: 'Artwork and writing',
    body: [
      'The artwork, card texts and writing on this site belong to Adrian Rasmussen and the people credited beside them. The I Ching, Gene Keys and Human Design belong to their own traditions and authors, which we name where we can.',
      'You may share a link to any page, and quote briefly with credit. For anything more, such as reproducing artwork or card texts, ask first.',
    ],
  },
  {
    id: 'as-is',
    heading: 'As it is',
    body: [
      'The site is offered as it is. We work to keep it correct and available, but cannot promise it will always be, and we are not liable for loss that comes from using it, to the extent the law allows.',
      'How we handle your information is set out in the privacy page.',
    ],
  },
  {
    id: 'changes',
    heading: 'Changes and contact',
    body: [
      <>We may update these terms, and will change the date above when we do. Using the site after that means you accept the update. Questions go to <a className="text-link underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</>,
    ],
  },
];

const TermsPage: React.FC = () => (
  <LegalPage
    kicker="Terms"
    title="Using Mandala Codes"
    intro="A few plain terms for using this site, its oracle, accounts and the intention wall."
    sections={SECTIONS}
    other={{ to: '/privacy', label: 'Privacy' }}
  />
);

export default TermsPage;
