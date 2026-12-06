'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
    COMPANIES,
    COMPANY_STORAGE_KEY,
    DEFAULT_COMPANY,
    getStoredCompany,
    setStoredCompany,
    isValidCompany,
} from '@/utils/companies';

const CompanyContext = createContext({
    company: DEFAULT_COMPANY,
    config: COMPANIES[DEFAULT_COMPANY],
    ready: false,
    setCompany: () => { },
});

export const CompanyProvider = ({ children }) => {
    const router = useRouter();
    const pathname = usePathname();
    // Start with the default so server and first client render match; real value is read after mount.
    const [company, setCompanyState] = useState(DEFAULT_COMPANY);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        const initial = getStoredCompany();
        // Pin this tab to its starting brand, so a later switch in another tab can't change it.
        try { window.sessionStorage.setItem(COMPANY_STORAGE_KEY, initial); } catch { /* storage unavailable */ }
        setCompanyState(initial);
        setReady(true);
    }, []);

    // Reflect the theme on <html data-company="..."> (CSS variables switch on this attribute).
    // Wait until the stored company is read, so the pre-paint script's value is not
    // briefly overwritten with the default.
    useEffect(() => {
        if (!ready) return;
        document.documentElement.setAttribute('data-company', COMPANIES[company].theme);
    }, [company, ready]);

    const setCompany = useCallback((next) => {
        if (!isValidCompany(next) || next === company) return;
        // Persist first: the axios interceptor reads it from storage for the very next request.
        setStoredCompany(next);
        setCompanyState(next);
        // Category/product IDs do not exist across companies, so leave detail pages.
        if (/^\/admin\/(category|product)\/[^/]+/.test(pathname || '')) {
            router.push('/admin/category');
        }
    }, [company, pathname, router]);

    return (
        <CompanyContext.Provider value={{ company, config: COMPANIES[company], ready, setCompany }}>
            {children}
        </CompanyContext.Provider>
    );
};

export const useCompany = () => useContext(CompanyContext);
