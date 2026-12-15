import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '../index.css';
import './oracle-app.css';
import './oracle-profile.css';
import './oracle-reading.css';
import OracleApp from './OracleApp';
import { installNativeSharing } from './sharing';
import { installPinchPeek } from '../lib/pinchPeek';

installPinchPeek();
installNativeSharing();
createRoot(document.getElementById('root')!).render(<BrowserRouter><OracleApp /></BrowserRouter>);
