import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { getSavedTeluguFontPref, applyGlobalTeluguFont } from './utils/teluguFonts'

// Apply user's saved Telugu font & style immediately (defaults to #1 Sree Krushnadevaraya)
const { fontId, styleId } = getSavedTeluguFontPref();
applyGlobalTeluguFont(fontId, styleId, false);

createRoot(document.getElementById('root')).render(
  <App />
)
