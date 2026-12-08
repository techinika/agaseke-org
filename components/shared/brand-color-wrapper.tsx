'use client';

import { ReactNode, useEffect } from 'react';
import { Organization } from '@/types/organization';
import { brandColorValues } from '@/lib/utils';

const DEFAULT_FAVICON = '/favicon.svg';

interface BrandColorWrapperProps {
  org: Pick<Organization, 'brandColor' | 'logoURL'>;
  applyColors?: boolean;
  children: ReactNode;
}

const DEFAULT_PRIMARY = '#FF0000';
const DEFAULT_PRIMARY_FOREGROUND = '#ffffff';

function setFavicon(url: string) {
  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
  for (const rel of rels) {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = url;
  }
}

function setRootCSSVars(primary: string, primaryForeground: string) {
  document.documentElement.style.setProperty('--primary', primary);
  document.documentElement.style.setProperty('--primary-foreground', primaryForeground);
}

function restoreRootCSSVars() {
  document.documentElement.style.removeProperty('--primary');
  document.documentElement.style.removeProperty('--primary-foreground');
}

export function OrgFaviconSync({ logoURL }: { logoURL?: string | null }) {
  useEffect(() => {
    setFavicon(logoURL || DEFAULT_FAVICON);
    return () => setFavicon(DEFAULT_FAVICON);
  }, [logoURL]);

  return null;
}

export function BrandColorWrapper({
  org,
  applyColors = true,
  children,
}: BrandColorWrapperProps) {
  useEffect(() => {
    setFavicon(org.logoURL || DEFAULT_FAVICON);
    return () => setFavicon(DEFAULT_FAVICON);
  }, [org.logoURL]);

  useEffect(() => {
    if (!applyColors) return;
    if (org.brandColor) {
      const { primary, primaryForeground } = brandColorValues(org.brandColor);
      setRootCSSVars(primary, primaryForeground);
    } else {
      setRootCSSVars(DEFAULT_PRIMARY, DEFAULT_PRIMARY_FOREGROUND);
    }
    return () => restoreRootCSSVars();
  }, [org.brandColor, applyColors]);

  return <>{children}</>;
}