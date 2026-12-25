import React from 'react';
import { LASTING_LINE } from '../utils/lastingLine';
import LegalPage, { CONTACT_EMAIL, type LegalSection } from './LegalPage';

const SECTIONS: LegalSection[] = [
  {
    id: 'browsing',
    heading: 'Just looking around',
    body: [
      'You can read the deck, the atlas and the library without an account. The pages carry no advertising. Cloudflare Web Analytics counts visits, without cookies and without identifying you. There are no other analytics or tracking scripts.',
      'Some things stay on your own device, in your browser storage: your chart if you are not signed in, a name you chose to sign wall words with, and display settings.',
    ],
  },
  {
    id: 'account',
    heading: 'If you make an account',
    body: [
      'You can sign in with Google, with a one-time code sent to your email, or with an email and password. We keep your email address and name, and a hashed form of your password if you set one. If you use Google, we receive basic profile details from Google, such as your name and email address, and nothing else.',
      'Signing in creates a session. A session record holds the time, the IP address and the browser details it was made from. We use it to keep you signed in and to protect the account.',
      'Sign-in codes are sent by email through Resend. Google sign-in is run by Google, under its own policy.',
    ],
  },
  {
    id: 'chart',
    heading: 'Your birth data and chart',
    body: [
      'The Hologenetic Profile asks for your birth date, birth time and birth place. It is worked out in your browser and kept on your device. If you are signed in, the same details and the finished chart are also saved to your account so they follow you to other browsers. Signing out removes the copy on that device.',
      'Birth places are searched in a list of cities we carry ourselves, from GeoNames data. Nothing you type is sent to GeoNames.',
      'You can remove your saved chart from the profile page, which deletes the copy held in your account.',
    ],
  },
  {
    id: 'collections',
    heading: 'Saved collections',
    body: ['If you are signed in and gather cards into named collections, we store the names you choose and the cards in them, tied to your account.'],
  },
  {
    id: 'wall',
    heading: 'The intention wall is public',
    body: [
      'Anything you leave on the intention wall is shown to everyone, at once, along with the piece it was left for and the date. If you add a name or an Instagram handle, those are shown too. Please do not write anything you want to keep private.',
      'An email address is optional. If you give one, only Adrian can see it, and it is never shown on the wall.',
      'We do not store your IP address with a wall entry. To limit spam, the IP address you send from is counted in a scrambled form, which is cleared after about a day. Links are not accepted on the wall, and Adrian can hide an entry.',
      ...(LASTING_LINE ? ['The words, without your name or Instagram, are also kept for good in a copy that anyone may be given. We can take an entry off this site and out of the next copy, but not out of a copy someone already has.'] : []),
      'There is no account behind a wall entry, so to have one removed, write to us and describe it.',
    ],
  },
  {
    id: 'voice',
    heading: 'Voice',
    body: ['The site does not take voice recordings from visitors. Recording and transcription tools exist only in the private studio used by Adrian.'],
  },
  {
    id: 'where',
    heading: 'Where it is held, and who else sees it',
    body: [
      'Everything is held on Cloudflare: account, chart and collection records in its D1 database, and wall entries and artwork in its R2 storage. Cloudflare also serves the site and runs the visit counter.',
      'Resend delivers sign-in emails. Google handles Google sign-in. No one else receives your data.',
      'We do not sell your information, rent it, or use it for advertising.',
    ],
  },
  {
    id: 'rights',
    heading: 'Access and deletion',
    body: [
      <>To see what we hold about you, to correct it, or to have your account and its records deleted, write to <a className="text-link underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the email address you signed in with. We will answer as soon as we can.</>,
      'If this page changes in a way that matters, the date at the top changes too.',
    ],
  },
];

const PrivacyPage: React.FC = () => (
  <LegalPage
    kicker="Privacy"
    title="What we keep, and why"
    intro="Mandala Codes keeps as little as it can. This page says plainly what is collected, where it lives, and how to ask for it back."
    sections={SECTIONS}
    other={{ to: '/terms', label: 'Terms' }}
  />
);

export default PrivacyPage;
