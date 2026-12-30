'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Logo } from '@/lib/logo';

const ChosenLogo = createContext<Logo | null>(null);

type Props = { logo: Logo | null; children: ReactNode };

/** Gives every part of the page the logo that the owner chose. */
export const LogoProvider = ({ logo, children }: Props) => <ChosenLogo value={logo}>{children}</ChosenLogo>;

/** The chosen logo, or null for the letters FAH. */
export const useLogo = () => useContext(ChosenLogo);
