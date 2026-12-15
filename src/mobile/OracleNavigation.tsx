import React, { useState, useCallback, useEffect } from 'react';
import { Sun, Moon, Share2, UserRound, Search, BookOpen, Mic, ChevronLeft } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDarkMode } from '../../DarkModeContext';
import { CARD_BY_NUMBER } from '../../data/oracleData';
import type {PassageAnchor} from '../../lib/oracle/authoring/passageContext';
import { currentReaderSection,currentNamedReaderSection } from './authoring/readerContext';
import OracleAuthoringSheet from './authoring/OracleAuthoringSheet';
import ReaderPreferences from './reading/ReaderPreferences';
import OracleShareSheet from './OracleShareSheet';
const ROOT_PLACES = ['/', '/universal-language', '/profile', '/the-systems', '/atlas', '/home'];
export default function OracleNavigation(_props: unknown) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const [shareOpen, setShareOpen] = useState(false);
  const [namedSectionId,setNamedSectionId]=useState<string>();
  const [recordSection, setRecordSection] = useState<string | null>(null);
  const [recordingCard,setRecordingCard]=useState<number|null>(null);
  const [startImmediately,setStartImmediately]=useState(false);
  const [passageAnchors,setPassageAnchors]=useState<PassageAnchor[]>([]);
  const closeRecording=useCallback(()=>{setRecordSection(null);setNamedSectionId(undefined);setRecordingCard(null);setPassageAnchors([]);setStartImmediately(false);if(new URLSearchParams(window.location.search).has('voiceSession'))navigate(window.location.pathname,{replace:true});},[navigate]);
  // A linked card's review travels in the address, so it opens once the card has loaded rather than on a timer.
  useEffect(()=>{if(/^\/universal-language\/\d+$/.test(pathname)&&new URLSearchParams(search).has('voiceSession')){setRecordingCard(null);setPassageAnchors([]);setNamedSectionId(undefined);setRecordSection('CODE');}},[pathname,search]);
  useEffect(()=>{const open=(e:Event)=>{const anchors=(e as CustomEvent<PassageAnchor[]>).detail;if(!anchors?.length)return;setRecordingCard(anchors[0].cardNumber);setPassageAnchors(anchors);setRecordSection(anchors[0].sectionId);};window.addEventListener('oracle:re-record',open);return()=>window.removeEventListener('oracle:re-record',open);},[]);
  useEffect(()=>{const open=(e:Event)=>{const detail=(e as CustomEvent<{sectionId?:string;anchors?:PassageAnchor[];cardNumber?:number}>).detail;setRecordingCard(detail?.cardNumber??detail?.anchors?.[0]?.cardNumber??null);setPassageAnchors(detail?.anchors??[]);setStartImmediately(false);setRecordSection(detail?.sectionId??currentReaderSection());};window.addEventListener('oracle:open-recording',open);return()=>window.removeEventListener('oracle:open-recording',open);},[]);
  const card = /^\/universal-language\/\d+$/.test(pathname) ? CARD_BY_NUMBER.get(Number(pathname.split('/').pop())) : undefined;
  // The five places in the bar are the top of the app. Anything opened from
  // them (a card, a piece, its wall, search, the journal) gets a way back to
  // exactly where the person was. Opened cold, with nothing behind it, Back
  // goes to the place it belongs under.
  const deeper = !ROOT_PLACES.includes(pathname) && pathname !== '/draw';
  const goBack = () => {
    if ((window.history.state as { idx?: number } | null)?.idx) navigate(-1);
    else navigate(/^\/(piece|wall)(\/|$)/.test(pathname) ? '/atlas' : '/universal-language', { replace: true });
  };
  return <>
    <header className="oracle-app-nav">
      <div className="oracle-app-lead">
        {deeper && <button className="oracle-app-back" aria-label="Back" onClick={goBack}><ChevronLeft size={24} strokeWidth={1.6} aria-hidden="true" /></button>}
        <Link to="/universal-language" aria-label="Oracle home" className="oracle-app-brand">Oracle</Link>
      </div>
      <div className="oracle-app-tools">
        {!card && <Link to="/search" aria-label="Search codes"><Search size={20} strokeWidth={1.6} aria-hidden="true" /></Link>}
        {!card && <Link to="/journal" aria-label="Reading journal"><BookOpen size={20} strokeWidth={1.6} aria-hidden="true" /></Link>}
        {!card && <Link to="/account" aria-label="Account and backup"><UserRound size={20} strokeWidth={1.6} aria-hidden="true" /></Link>}

        {card && <button className="oracle-record-trigger" aria-label="Record a voice rewrite" onClick={event=>{const named=currentNamedReaderSection();event.currentTarget.focus({preventScroll:true});setNamedSectionId(named);setRecordingCard(null);setPassageAnchors([]);setStartImmediately(false);setRecordSection(currentReaderSection());}}><Mic size={18} aria-hidden="true"/><span>Record</span></button>}
        {card && <button className="oracle-record-trigger oracle-passage-trigger" aria-label="Open passage tools" title="Open passage tools: choose a passage, find it in your book, connect passages" onClick={()=>window.dispatchEvent(new Event('oracle:toggle-passage-tools'))}><BookOpen size={18} aria-hidden="true"/><span>Passage tools</span></button>}
        {card && <ReaderPreferences cardNumber={card.number} />}
        {card && <button aria-label="Share this code" onClick={() => setShareOpen(true)}><Share2 size={20} strokeWidth={1.6} aria-hidden="true" /></button>}
        <button onClick={toggleDarkMode} aria-label={isDarkMode ? 'Use light appearance' : 'Use dark appearance'}>{isDarkMode ? <Sun size={20} strokeWidth={1.6} aria-hidden="true" /> : <Moon size={19} strokeWidth={1.6} aria-hidden="true" />}</button>
      </div>
    </header>
    {card && recordSection && <OracleAuthoringSheet cardNumber={recordingCard??card.number} sectionId={recordSection} namedSectionId={namedSectionId} anchors={passageAnchors} startImmediately={startImmediately} onClose={closeRecording} />}
    {card && <OracleShareSheet key={card.number} open={shareOpen} onClose={() => setShareOpen(false)} cardNumber={card.number} cardName={card.card_name} />}
  </>;
}
/* The bar's own marks, drawn for the Oracle rather than taken from a stock set:
   a hexagram for the deck, a coin for the draw, a chart wheel for your birthday,
   a compass needle for the systems and a globe with one light for the Atlas. One stroke weight, one size. */
const TabIcon = ({ children }: { children: React.ReactNode }) => <svg className="oracle-tab-icon" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const IndexIcon = () => <TabIcon><path d="M5 4.5h14M5 8.5h5.5M13.5 8.5H19M5 12.5h14M5 16.5h5.5M13.5 16.5H19M5 20.5h14" /></TabIcon>;
const DrawIcon = () => <TabIcon><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5.6" strokeOpacity=".55" /><rect x="10" y="10" width="4" height="4" /></TabIcon>;
const BirthdayIcon = () => <TabIcon><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.4" /><path d="M12 3.5v5.1M12 15.4v5.1M3.5 12h5.1M15.4 12h5.1" strokeOpacity=".55" /></TabIcon>;
const ExploreIcon = () => <TabIcon><circle cx="12" cy="12" r="8.5" /><path d="M14.8 9.2 13.2 13.2 9.2 14.8 10.8 10.8Z" fill="currentColor" fillOpacity=".25" /></TabIcon>;
const AtlasIcon = () => <TabIcon><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5Z" strokeOpacity=".55" /><circle cx="15.2" cy="8.6" r="1.3" fill="currentColor" stroke="none" /></TabIcon>;
export function OracleTabBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return <nav className="oracle-app-tabs" aria-label="Oracle">
    <Link to="/universal-language" aria-current={pathname.startsWith('/universal-language') ? 'page' : undefined}><span className="oracle-tab-mark"><IndexIcon /></span><span>Index</span></Link>
    <Link to="/profile" aria-current={pathname.startsWith('/profile') ? 'page' : undefined}><span className="oracle-tab-mark"><BirthdayIcon /></span><span>Birthday</span></Link>
    <button aria-label="Draw a card" onClick={() => navigate('/draw', {state:{returnTo:pathname}})}><span className="oracle-tab-mark"><DrawIcon /></span><span>Draw</span></button>
    <Link to="/the-systems" aria-current={pathname === '/the-systems' ? 'page' : undefined}><span className="oracle-tab-mark"><ExploreIcon /></span><span>Explore</span></Link>
    <Link to="/atlas" aria-current={/^\/(atlas|piece|wall)(\/|$)/.test(pathname) ? 'page' : undefined}><span className="oracle-tab-mark"><AtlasIcon /></span><span>Atlas</span></Link>
  </nav>;
}
export const NAV_ITEMS = [
  { path: '/universal-language', label: 'Oracle' },
  { path: '/profile', label: 'Birthday' },
  { path: '/the-systems', label: 'Explore' },
];
