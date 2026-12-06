// Company (brand) configuration for the admin area.
// To use the real VIBROZ logo later, change `logo` of `vibroz` below to the new file in /public/images.
export const COMPANY_STORAGE_KEY = 'company';
export const DEFAULT_COMPANY = 'farsight';

export const COMPANIES = {
    farsight: {
        label: 'FarSight',
        logo: '/images/farsight-logo.png',
        logoAlt: 'Farsight Logo',
        // Theme values live in app/globals.css ([data-company="..."]); the key is used as the data attribute.
        theme: 'farsight',
    },
    vibroz: {
        label: 'VIBROZ',
        logo: '/images/vibroz-logo.png', // official logo from the client (734x370, transparent)
        logoAlt: 'VIBROZ Logo',
        theme: 'vibroz',
    },
};

export const COMPANY_KEYS = Object.keys(COMPANIES);

export const isValidCompany = (key) => COMPANY_KEYS.includes(key);

// The company is remembered per tab (sessionStorage), so switching brand in one tab
// never changes what another open tab sends. localStorage only holds the last choice,
// used as the starting brand for a NEW tab.
// SSR-safe read of the active company for this tab.
export const getStoredCompany = () => {
    if (typeof window === 'undefined') return DEFAULT_COMPANY;
    try {
        const tab = window.sessionStorage.getItem(COMPANY_STORAGE_KEY);
        if (isValidCompany(tab)) return tab;
        const last = window.localStorage.getItem(COMPANY_STORAGE_KEY);
        return isValidCompany(last) ? last : DEFAULT_COMPANY;
    } catch {
        return DEFAULT_COMPANY;
    }
};

// Persist a company choice for this tab (and as the default for new tabs).
export const setStoredCompany = (key) => {
    if (typeof window === 'undefined' || !isValidCompany(key)) return;
    try {
        window.sessionStorage.setItem(COMPANY_STORAGE_KEY, key);
        window.localStorage.setItem(COMPANY_STORAGE_KEY, key);
    } catch {
        // storage unavailable (private mode quota etc.): the in-memory state still switches
    }
};
