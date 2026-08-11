import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';

export interface OptionItem {
  value: string;
  label: string;
  subLabel?: string;
  group?: string;
  badge?: string;
}

interface SearchableSelectProps {
  options: (OptionItem | string)[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  allowCustom?: boolean;
  customPlaceholder?: string;
  emptyText?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = '-- Pilih --',
  searchPlaceholder = 'Ketik untuk mencari...',
  className = '',
  disabled = false,
  required = false,
  allowCustom = false,
  customPlaceholder = 'Atau ketik opsi baru...',
  emptyText = 'Tidak ada hasil yang cocok'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Normalize options into OptionItem[]
  const normalizedOptions = useMemo<OptionItem[]>(() => {
    return options.map(opt => {
      if (typeof opt === 'string') {
        return { value: opt, label: opt };
      }
      return opt;
    });
  }, [options]);

  // Selected option label
  const selectedOption = useMemo(() => {
    return normalizedOptions.find(o => o.value === value);
  }, [normalizedOptions, value]);

  // Filtered options based on search term
  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return normalizedOptions;
    const term = searchTerm.toLowerCase();
    return normalizedOptions.filter(o => 
      o.label.toLowerCase().includes(term) ||
      o.value.toLowerCase().includes(term) ||
      (o.subLabel && o.subLabel.toLowerCase().includes(term)) ||
      (o.group && o.group.toLowerCase().includes(term))
    );
  }, [normalizedOptions, searchTerm]);

  // Grouped options if groups exist
  const groupedOptions = useMemo(() => {
    const groups: { [key: string]: OptionItem[] } = {};
    const ungrouped: OptionItem[] = [];

    filteredOptions.forEach(opt => {
      if (opt.group) {
        if (!groups[opt.group]) groups[opt.group] = [];
        groups[opt.group].push(opt);
      } else {
        ungrouped.push(opt);
      }
    });

    return { groups, ungrouped };
  }, [filteredOptions]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearchTerm('');
    setIsCustomMode(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setSearchTerm('');
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Trigger Button or Custom Input */}
      {isCustomMode ? (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={customPlaceholder}
            autoFocus
            className="w-full bg-slate-50 dark:bg-slate-800 border border-amber-400 dark:border-amber-600 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
          />
          <button
            type="button"
            onClick={() => setIsCustomMode(false)}
            className="px-2.5 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition whitespace-nowrap"
            title="Kembali ke Pilihan List"
          >
            Pilih List
          </button>
        </div>
      ) : (
        <div
          onClick={() => {
            if (!disabled) setIsOpen(!isOpen);
          }}
          className={`w-full bg-slate-50 dark:bg-slate-800 border ${
            isOpen 
              ? 'border-amber-500 ring-2 ring-amber-500/20' 
              : 'border-slate-300 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-600'
          } rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white cursor-pointer transition flex items-center justify-between gap-2 min-h-[38px] ${
            disabled ? 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-900' : ''
          }`}
        >
          <div className="flex items-center gap-2 truncate flex-1">
            {selectedOption ? (
              <span className="truncate text-slate-900 dark:text-white font-bold">
                {selectedOption.label}
                {selectedOption.subLabel && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal ml-1.5">
                    ({selectedOption.subLabel})
                  </span>
                )}
              </span>
            ) : value ? (
              <span className="truncate text-slate-900 dark:text-white font-bold">
                {value}
              </span>
            ) : (
              <span className="text-slate-400 dark:text-slate-500 font-normal truncate">
                {placeholder}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {value && !required && !disabled && (
              <button
                type="button"
                onClick={handleClear}
                className="p-1 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </div>
        </div>
      )}

      {/* Hidden input to support HTML form validation if required */}
      {required && (
        <input
          type="text"
          value={value}
          required
          readOnly
          tabIndex={-1}
          className="sr-only"
        />
      )}

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-100 max-h-72 flex flex-col">
          {/* Search Box */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 sticky top-0 z-10 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-slate-900 dark:text-white font-semibold placeholder:text-slate-400 outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Options List */}
          <div className="overflow-y-auto p-1.5 space-y-1 flex-1 text-xs">
            {allowCustom && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsCustomMode(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold flex items-center justify-between transition border border-amber-200/80 dark:border-amber-800/80 mb-1"
              >
                <span>✨ Input Manual / Ketik Sendiri...</span>
              </button>
            )}

            {filteredOptions.length === 0 ? (
              <div className="p-3 text-center text-slate-400 dark:text-slate-500 text-xs italic">
                {emptyText}
                {searchTerm && allowCustom && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => handleSelect(searchTerm)}
                      className="px-3 py-1 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs"
                    >
                      Gunakan "{searchTerm}"
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Ungrouped Options */}
                {groupedOptions.ungrouped.map(opt => (
                  <div
                    key={opt.value}
                    onClick={() => handleSelect(opt.value)}
                    className={`px-2.5 py-2 rounded-lg cursor-pointer transition flex items-center justify-between gap-2 ${
                      value === opt.value
                        ? 'bg-amber-500 text-slate-950 font-extrabold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="truncate">{opt.label}</span>
                      {opt.subLabel && (
                        <span className={`text-[10px] truncate ${value === opt.value ? 'text-slate-900 opacity-80' : 'text-slate-400 dark:text-slate-500'}`}>
                          {opt.subLabel}
                        </span>
                      )}
                    </div>
                    {opt.badge && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold shrink-0 ${
                        value === opt.value ? 'bg-slate-900/20 text-slate-950' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {opt.badge}
                      </span>
                    )}
                    {value === opt.value && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </div>
                ))}

                {/* Grouped Options */}
                {(Object.entries(groupedOptions.groups) as [string, OptionItem[]][]).map(([groupName, groupItems]) => (
                  <div key={groupName} className="space-y-0.5 pt-1">
                    <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/30 rounded-md">
                      {groupName} ({groupItems.length})
                    </div>
                    {groupItems.map(opt => (
                      <div
                        key={opt.value}
                        onClick={() => handleSelect(opt.value)}
                        className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition flex items-center justify-between gap-2 pl-4 ${
                          value === opt.value
                            ? 'bg-amber-500 text-slate-950 font-extrabold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium'
                        }`}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="truncate">{opt.label}</span>
                          {opt.subLabel && (
                            <span className={`text-[10px] truncate ${value === opt.value ? 'text-slate-900 opacity-80' : 'text-slate-400 dark:text-slate-500'}`}>
                              {opt.subLabel}
                            </span>
                          )}
                        </div>
                        {opt.badge && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold shrink-0 ${
                            value === opt.value ? 'bg-slate-900/20 text-slate-950' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}>
                            {opt.badge}
                          </span>
                        )}
                        {value === opt.value && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                    ))}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
