'use client';
import AppSelect from './app-select';
import {useEffect,useState,type ReactNode} from 'react';
import {ThemeProvider,useTheme} from 'next-themes';
import {Palette} from 'lucide-react';
import {DEFAULT_THEME,brandTheme,type BrandTheme} from '../lib/theme-brand';
import {syncThemeBrand} from '../lib/client/theme-brand';
import './visual-theme.css';
// Production renders a private app/layout.tsx (docs/PRIVATE_RELEASES.md), so site-wide shared styles and effects hang
// off this provider, which both layouts use, rather than off the shared layout alone (docs/XIUXIAN_FX.md).
import './xiuxian-fx.css';
import SpiritTouch from './spirit-touch';
import {ChristmasLayer} from './christmas';
import {SpringLayer} from './spring-festival';
import {FestivalLayers} from './festivals';

export function VisualThemeProvider({children,initialTheme=DEFAULT_THEME}:{children:ReactNode;initialTheme?:BrandTheme}){
 return <ThemeProvider attribute="class" themes={['classic','wuxia']} value={{classic:'classic-theme',wuxia:'wuxia-theme'}} defaultTheme={brandTheme(initialTheme)} storageKey="yulin-ui-theme" enableSystem={false} enableColorScheme={false} disableTransitionOnChange>
  <ThemeBrowserColor/><SpiritTouch/><ChristmasLayer/><SpringLayer/><FestivalLayers/>{children}
 </ThemeProvider>;
}

function ThemeBrowserColor(){
 const {theme,setTheme}=useTheme();
 useEffect(()=>{
  if(!theme)return;
  if(theme!=='classic'&&theme!=='wuxia'){setTheme(DEFAULT_THEME);return;}
  syncThemeBrand(document,theme);
 },[theme,setTheme]);
 return null;
}

/** compact: an icon button for the club header, the themed trigger overlays the palette icon and opens the site menu. */
export function ThemeSwitcher({compact=false}:{compact?:boolean}){
 const {theme,setTheme}=useTheme(),[mounted,setMounted]=useState(false);
 const selected=mounted?brandTheme(theme):DEFAULT_THEME;
 useEffect(()=>setMounted(true),[]);
 return <label className={'visual-theme-picker'+(compact?' is-compact':'')}><Palette size={compact?18:16} aria-hidden="true"/>
  <AppSelect aria-label="切换主题" title="切换主题，并记住这台设备的选择" value={selected} disabled={!mounted} onChange={event=>{const value=event.target.value;if(value==='classic'||value==='wuxia')setTheme(value)}}>
   <option value="classic">清雅原版</option><option value="wuxia">水墨江湖</option>
  </AppSelect>
 </label>;
}

export function useVisualTheme(){return useTheme().theme==='wuxia'}
