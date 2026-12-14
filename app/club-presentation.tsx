'use client';
import type {ReactNode} from 'react';
import {ThemeSwitcher} from './visual-theme';

// 这里仅决定站点外观。页面切换、用户授权、活动和通知逻辑仍由 ClubApp 管理。
export function ClubHeaderTheme(){
 return <ThemeSwitcher compact/>;
}

export type WelcomeProps={name:string;openProfile:()=>void;children:ReactNode};
export function ClubWelcome({children}:WelcomeProps){
 return <>{children}</>;
}

export function EventCardDecoration(){
 return null;
}
