'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FaChevronDown, FaCheck } from 'react-icons/fa';
import { COMPANIES, COMPANY_KEYS } from '@/utils/companies';
import { useCompany } from '@/utils/CompanyContext';

// Company dropdown: button + listbox (arrow keys, Enter/Space, Escape, outside click).
const CompanySwitcher = () => {
    const { company, ready, setCompany } = useCompany();
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const rootRef = useRef(null);
    const buttonRef = useRef(null);
    const listRef = useRef(null);

    const openList = () => {
        setActiveIndex(Math.max(0, COMPANY_KEYS.indexOf(company)));
        setOpen(true);
    };

    const closeList = (returnFocus = true) => {
        setOpen(false);
        if (returnFocus) buttonRef.current?.focus();
    };

    const choose = (key) => {
        setCompany(key);
        closeList();
    };

    // Move focus into the listbox when it opens
    useEffect(() => {
        if (open) listRef.current?.focus();
    }, [open]);

    // Close on outside click
    useEffect(() => {
        if (!open) return;
        const onDown = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('touchstart', onDown);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('touchstart', onDown);
        };
    }, [open]);

    const onButtonKeyDown = (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openList();
        }
    };

    const onListKeyDown = (e) => {
        const last = COMPANY_KEYS.length - 1;
        switch (e.key) {
            case 'ArrowDown': e.preventDefault(); setActiveIndex((i) => Math.min(i + 1, last)); break;
            case 'ArrowUp': e.preventDefault(); setActiveIndex((i) => Math.max(i - 1, 0)); break;
            case 'Home': e.preventDefault(); setActiveIndex(0); break;
            case 'End': e.preventDefault(); setActiveIndex(last); break;
            case 'Enter':
            case ' ': e.preventDefault(); choose(COMPANY_KEYS[activeIndex]); break;
            case 'Escape': e.preventDefault(); closeList(); break;
            case 'Tab': setOpen(false); break;
            default: break;
        }
    };

    const current = COMPANIES[company];

    return (
        // Hidden (space kept) until the stored company is known, so it never shows the wrong brand on load
        <div ref={rootRef} className={`relative shrink-0 ${ready ? '' : 'invisible'}`} aria-hidden={!ready || undefined}>
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={`Company: ${current.label}. Change company`}
                onClick={() => (open ? closeList(false) : openList())}
                onKeyDown={onButtonKeyDown}
                className="flex items-center gap-2 rounded-lg border border-brand bg-white px-3 py-1.5 text-sm font-semibold text-brand-hover hover:bg-brand-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-1"
            >
                <img src={current.logo} alt="" aria-hidden="true" className="hidden sm:block h-5 w-auto max-w-[90px] object-contain" />
                <span>{current.label}</span>
                <FaChevronDown aria-hidden="true" className={`text-xs transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <ul
                    ref={listRef}
                    role="listbox"
                    tabIndex={-1}
                    aria-label="Company"
                    aria-activedescendant={`company-option-${COMPANY_KEYS[activeIndex]}`}
                    onKeyDown={onListKeyDown}
                    className="absolute left-0 z-30 mt-1 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-gray-200 bg-white py-1 shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
                >
                    {COMPANY_KEYS.map((key, index) => {
                        const selected = key === company;
                        return (
                            <li
                                key={key}
                                id={`company-option-${key}`}
                                role="option"
                                aria-selected={selected}
                                onClick={() => choose(key)}
                                onMouseEnter={() => setActiveIndex(index)}
                                className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm ${index === activeIndex ? 'bg-brand-soft' : ''} ${selected ? 'font-semibold text-brand-hover' : 'text-gray-700'}`}
                            >
                                <img src={COMPANIES[key].logo} alt="" aria-hidden="true" className="h-6 w-16 shrink-0 object-contain object-left" />
                                <span className="flex-1">{COMPANIES[key].label}</span>
                                {selected && <FaCheck aria-hidden="true" className="text-xs" />}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export default CompanySwitcher;
