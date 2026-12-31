import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ChevronDown,
  Menu,
  X,
  ArrowRight,
  MapPin,
  Mail,
  Phone
} from './FaIcons';
import { STORE_INFO } from '../data/giftStudioData';
import { apiService } from '../services/api';
import { getCachedData, setCachedData, CACHE_KEYS } from '../utils/cache';
import resolveImageUrl from '../utils/image';

const DEFAULT_SETTINGS = {
  facebook_url: 'https://www.facebook.com/share/1JdovZsxve/?mibextid=wwXIfr',
  whatsapp_url: 'https://wa.me/919855840007',
  instagram_url: 'https://www.instagram.com/new_modi_enterprises?avpt=MTUzYXFrbTQxZmhscA%3D%3D&utm_source=qr',
  bulk_enquiry_phone: '9855840007',
  support_email: 'modient93@gmail.com'
};

const Header = ({
  searchQuery = '',
  setSearchQuery,
  onSelectCategory,
  activeCategory: propActiveCategory
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isContactActive = location.pathname === '/contact';

  // Automatically extract active category from URL /category/:slug if not explicitly provided
  const categoryMatch = location.pathname.match(/^\/category\/?([^/]*)/);
  const urlCategorySlug = categoryMatch ? (categoryMatch[1] || 'all') : null;
  const activeCategory = propActiveCategory !== undefined ? propActiveCategory : (urlCategorySlug || 'all');

  const [categories, setCategories] = useState(() => {
    const cached = getCachedData(CACHE_KEYS.CATEGORIES, null);
    return Array.isArray(cached) ? cached : [];
  });
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(() => {
    const cached = getCachedData(CACHE_KEYS.CATEGORIES, null);
    return !Array.isArray(cached) || cached.length === 0;
  });
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [storeSettings, setStoreSettings] = useState(() => {
    return getCachedData(CACHE_KEYS.STORE_SETTINGS, DEFAULT_SETTINGS);
  });

  // Live Search state
  const [internalSearch, setInternalSearch] = useState(searchQuery || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchWrapRef = useRef(null);
  const headerRef = useRef(null);
  const [mobileMenuTop, setMobileMenuTop] = useState(0);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const handleToggleMobileMenu = () => {
    setIsMobileSearchOpen(false);
    if (!isMobileMenuOpen && headerRef.current) {
      const rect = headerRef.current.getBoundingClientRect();
      setMobileMenuTop(Math.max(0, Math.round(rect.height)));
    }
    setIsMobileMenuOpen((prev) => !prev);
  };

  const handleOpenMobileSearch = () => {
    setIsMobileSearchOpen(true);
  };

  const clearSearch = () => {
    setInternalSearch('');
    if (setSearchQuery) setSearchQuery('');
    setSuggestions([]);
    setShowDropdown(false);
  };

  useEffect(() => {
    setInternalSearch(searchQuery || '');
  }, [searchQuery]);

  // Close desktop search dropdown when clicking outside or pressing Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    const handleDesktopKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleDesktopKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleDesktopKeyDown);
    };
  }, []);

  // Lock background page scroll while mobile menu drawer or search overlay is open.
  // Only lock <body> (never <html>) so sticky header never detaches on scrolled pages.
  useEffect(() => {
    if (!isMobileMenuOpen && !isMobileSearchOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileMenuOpen(false);
      }
      if (window.innerWidth >= 768) {
        setIsMobileSearchOpen(false);
      }
      if (isMobileMenuOpen && headerRef.current) {
        const rect = headerRef.current.getBoundingClientRect();
        setMobileMenuTop(Math.max(0, Math.round(rect.height)));
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isMobileSearchOpen) {
          setIsMobileSearchOpen(false);
        } else if (isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
        }
      }
    };

    const handlePopState = () => {
      setIsMobileSearchOpen(false);
      setIsMobileMenuOpen(false);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isMobileMenuOpen, isMobileSearchOpen]);

  // Debounced live product suggestions fetch with stale-response cancellation
  useEffect(() => {
    const term = (internalSearch || '').trim();
    if (!term) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    let isCancelled = false;
    const timer = setTimeout(async () => {
      try {
        setIsSearching(true);
        const res = await apiService.getProducts({ search: term });
        if (!isCancelled && res?.success && Array.isArray(res.products)) {
          setSuggestions(res.products.slice(0, 6));
          setShowDropdown(true);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Failed to fetch search suggestions:', err);
        }
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    }, 280);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [internalSearch]);

  const handleSearchSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setShowDropdown(false);
    setIsMobileSearchOpen(false);
    setIsMobileMenuOpen(false);
    const q = (internalSearch || '').trim();
    if (setSearchQuery) setSearchQuery(q);
    if (q) {
      navigate(`/category?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/category');
    }
  };

  const handleSelectSuggestion = (product) => {
    setShowDropdown(false);
    setIsMobileSearchOpen(false);
    setIsMobileMenuOpen(false);
    if (product.slug) {
      navigate(`/product/${product.slug}`);
    } else if (product.id) {
      navigate(`/product/${product.id}`);
    }
  };

  // Fetch categories and store settings dynamically (Stale-While-Revalidate)
  useEffect(() => {
    let isMounted = true;
    const loadHeaderData = async () => {
      try {
        const [catData, settingsData] = await Promise.allSettled([
          apiService.getCategories(),
          apiService.getSettings()
        ]);

        if (catData.status === 'fulfilled' && catData.value?.success && isMounted) {
          const fetchedCats = catData.value.categories || [];
          setCategories(fetchedCats);
          setIsCategoriesLoading(false);
          setCachedData(CACHE_KEYS.CATEGORIES, fetchedCats);
        }

        if (settingsData.status === 'fulfilled' && settingsData.value?.success && settingsData.value?.settings && isMounted) {
          setStoreSettings(settingsData.value.settings);
          setCachedData(CACHE_KEYS.STORE_SETTINGS, settingsData.value.settings);
        }
      } catch (err) {
        console.error('Header: failed to fetch categories or settings', err);
      } finally {
        if (isMounted) setIsCategoriesLoading(false);
      }
    };
    loadHeaderData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Filter top-level categories that have show_in_navbar = 1 (strictly product categories, max 10)
  const navbarCategories = categories
    .filter(c => (c.parent_id === null || c.parent_id === undefined) && Boolean(c.show_in_navbar) && (c.section_type === 'category' || !c.section_type))
    .slice(0, 10);

  // Map subcategories by parent_id
  const subcategoriesByParent = {};
  categories.forEach(c => {
    if (c.parent_id !== null && c.parent_id !== undefined) {
      if (!subcategoriesByParent[c.parent_id]) {
        subcategoriesByParent[c.parent_id] = [];
      }
      subcategoriesByParent[c.parent_id].push(c);
    }
  });

  // Row splitting: first 6 in primary row, 7-10 in expandable row
  const primaryRow = navbarCategories.slice(0, 6);
  const overflowRow = navbarCategories.slice(6);
  const hasOverflow = navbarCategories.length > 6;

  return (
    <>
      {isMobileMenuOpen && (
        <div className="lg:hidden w-full shrink-0" style={{ height: `${mobileMenuTop}px` }} />
      )}

      <header
        ref={headerRef}
        className={`w-full top-0 z-50 bg-white shadow-md ${
          isMobileMenuOpen ? 'fixed inset-x-0' : 'sticky'
        }`}
        style={{ borderBottom: '1px solid rgba(212, 175, 55, 0.35)' }}
      >
        <div style={{ borderBottom: '1px solid rgba(212, 175, 55, 0.25)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleToggleMobileMenu}
                className="lg:hidden p-1.5 rounded-md cursor-pointer border-none bg-transparent shrink-0 text-[#182C20] active:bg-stone-100"
                aria-label="Toggle Menu"
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>

              <Link
                to="/"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsMobileSearchOpen(false);
                  if (onSelectCategory) onSelectCategory('all');
                  if (setSearchQuery) setSearchQuery('');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center text-left bg-transparent border-none cursor-pointer p-0 no-underline text-inherit group shrink-0"
              >
                <img
                  src="/images/modi_logo_transparent-Photoroom.png"
                  alt="Modi Creations Logo"
                  className="h-12 sm:h-[52px] md:h-[62px] w-auto object-contain shrink-0 transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    e.currentTarget.src = '/images/gift_logo.jpeg';
                  }}
                />
              </Link>
            </div>

            <div ref={searchWrapRef} className="flex-1 max-w-lg lg:max-w-xl hidden md:block relative mx-4 lg:mx-8">
              <form
                onSubmit={handleSearchSubmit}
                className="relative flex items-center bg-stone-100/90 hover:bg-stone-100 focus-within:bg-white border border-stone-300 focus-within:border-[#D4AF37] shadow-sm rounded-full px-4 py-2 transition-colors"
              >
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="bg-transparent border-none p-0 cursor-pointer text-[#D4AF37] mr-2 shrink-0 flex items-center"
                >
                  <Search className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  className="w-full bg-transparent text-xs sm:text-sm text-[#182C20] placeholder-stone-500 focus:outline-none tracking-wide"
                  value={internalSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setInternalSearch(val);
                    if (setSearchQuery) setSearchQuery(val);
                    setShowDropdown(true);
                  }}
                  onFocus={() => {
                    if (suggestions.length > 0) setShowDropdown(true);
                  }}
                  placeholder="Search Gifts, Hampers, Occasions..."
                />
                {internalSearch && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="text-stone-400 hover:text-black ml-1 cursor-pointer bg-transparent border-none p-0 flex items-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>

              {showDropdown && internalSearch.trim().length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-[#BACBBD] overflow-hidden z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                  {isSearching ? (
                    <div className="p-4 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-[#1B7A43] border-t-transparent rounded-full animate-spin" />
                      Searching gifts...
                    </div>
                  ) : suggestions.length > 0 ? (
                    <div>
                      <div className="px-4 py-2 bg-[#EAF2EC] border-b border-[#BACBBD]/40 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#145E33] uppercase tracking-wider">
                          Products ({suggestions.length})
                        </span>
                        <button
                          type="button"
                          onClick={handleSearchSubmit}
                          className="text-[11px] font-semibold text-[#145E33] hover:underline bg-transparent border-none cursor-pointer flex items-center gap-1"
                        >
                          View all results <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                      <ul className="divide-y divide-stone-100 max-h-72 overflow-y-auto m-0 p-0 list-none">
                        {suggestions.map((prod) => (
                          <li key={prod.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectSuggestion(prod)}
                              className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-[#F2F7F3] transition cursor-pointer bg-transparent border-none"
                            >
                              <img
                                src={resolveImageUrl(prod.image || (Array.isArray(prod.images) ? prod.images[0] : null))}
                                alt={prod.title}
                                className="w-10 h-10 rounded-lg object-cover bg-stone-100 shrink-0 border border-stone-200"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-stone-900 truncate m-0">
                                  {prod.title}
                                </p>
                                <p className="text-[11px] text-stone-500 truncate m-0">
                                  {prod.category || 'Luxury Gift'}
                                </p>
                              </div>
                              <span className="text-xs font-bold text-[#145E33] shrink-0">
                                {prod.price || (prod.priceNum ? `₹${Number(prod.priceNum).toLocaleString('en-IN')}` : '')}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                      <div className="p-2.5 bg-stone-50 border-t border-stone-100 text-center">
                        <button
                          type="button"
                          onClick={handleSearchSubmit}
                          className="w-full py-1.5 rounded-lg bg-[#145E33] hover:bg-[#0D4423] text-white text-xs font-semibold cursor-pointer transition border-none shadow-xs flex items-center justify-center gap-1.5"
                        >
                          Search for "{internalSearch}" <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-5 text-center">
                      <p className="text-xs font-semibold text-stone-700 m-0">No gifts found for "{internalSearch}"</p>
                      <p className="text-[11px] text-stone-500 mt-1 mb-3">Try searching for keywords like "carry bags", "diwali", "hampers"</p>
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="px-4 py-1.5 rounded-full bg-[#145E33] text-white text-xs font-semibold border-none cursor-pointer hover:bg-[#0D4423]"
                      >
                        Browse All Categories
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleOpenMobileSearch}
                aria-label="Open search"
                aria-expanded={isMobileSearchOpen}
                className="md:hidden w-9 h-9 rounded-full flex items-center justify-center border-none bg-transparent cursor-pointer shrink-0 transition-colors text-[#182C20] active:bg-stone-100"
              >
                <Search className="w-5 h-5" />
              </button>

              <Link
                to="/contact"
                className={`hidden sm:inline-flex items-center justify-center text-xs sm:text-sm font-semibold px-3 sm:px-4 py-1.5 sm:py-2 rounded-full transition-colors duration-200 no-underline cursor-pointer border shrink-0 ${isContactActive
                  ? 'bg-[#D4AF37] text-stone-900 border-[#D4AF37] shadow-xs'
                  : 'bg-[#182C20] lg:hover:bg-[#D4AF37] text-white lg:hover:text-stone-900 border-[#182C20] lg:hover:border-[#D4AF37] shadow-2xs'
                }`}
              >
                Contact Us
              </Link>

              <a
                href={storeSettings.facebook_url || DEFAULT_SETTINGS.facebook_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex w-9 h-9 rounded-full bg-[#182C20] border border-[#182C20] text-white lg:hover:bg-[#D4AF37] lg:hover:border-[#D4AF37] lg:hover:text-stone-900 items-center justify-center transition-all duration-200 no-underline shadow-2xs lg:hover:scale-105 cursor-pointer shrink-0"
                aria-label="Facebook"
              >
                <i className="fa-brands fa-facebook-f text-base"></i>
              </a>

              <a
                href={storeSettings.instagram_url || DEFAULT_SETTINGS.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex w-9 h-9 rounded-full bg-[#182C20] border border-[#182C20] text-white lg:hover:bg-[#D4AF37] lg:hover:border-[#D4AF37] lg:hover:text-stone-900 items-center justify-center transition-all duration-200 no-underline shadow-2xs lg:hover:scale-105 cursor-pointer shrink-0"
                aria-label="Instagram"
              >
                <i className="fa-brands fa-instagram text-lg"></i>
              </a>

              <a
                href={storeSettings.whatsapp_url || DEFAULT_SETTINGS.whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#182C20] border border-[#182C20] text-white lg:hover:bg-[#D4AF37] lg:hover:border-[#D4AF37] lg:hover:text-stone-900 flex items-center justify-center transition-all duration-200 no-underline shadow-2xs lg:hover:scale-105 cursor-pointer shrink-0"
                aria-label="WhatsApp"
              >
                <i className="fa-brands fa-whatsapp text-base sm:text-lg"></i>
              </a>
            </div>
          </div>
        </div>

        <nav
          aria-label="Main Navigation"
          className="hidden lg:block relative min-h-[48px] shadow-xs select-none"
          style={{
            background: 'linear-gradient(180deg, #FAF6EE 0%, #EFE7D8 50%, #E6DCB8 100%)',
            borderTop: '1px solid rgba(212, 175, 55, 0.4)',
            borderBottom: '2px solid rgba(212, 175, 55, 0.55)'
          }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {isCategoriesLoading && navbarCategories.length === 0 ? (
              <div className="flex items-center justify-center gap-3 py-2 h-[48px]">
                <div className="w-24 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
                <div className="w-28 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
                <div className="w-20 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
                <div className="w-32 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
                <div className="w-24 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
                <div className="w-28 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
                <div className="w-20 h-6 bg-[#C8DACB]/60 rounded-full animate-pulse" />
              </div>
            ) : (
              <ul className="flex items-center justify-center gap-2 xl:gap-3 text-sm font-bold text-[#15241B] list-none m-0 py-1.5 flex-wrap min-h-[48px]">
                {primaryRow.map((cat) => {
                  const subcats = subcategoriesByParent[cat.id] || [];
                  const hasSubcats = subcats.length > 0;
                  const isActive = activeCategory === cat.slug || String(activeCategory) === String(cat.id);
                  const isOpen = activeDropdown === cat.id;

                  return (
                    <li
                      key={cat.id}
                      className="relative group"
                      onMouseEnter={() => hasSubcats && setActiveDropdown(cat.id)}
                      onMouseLeave={() => hasSubcats && setActiveDropdown(null)}
                    >
                      <Link
                        to={`/category/${cat.slug || cat.id}`}
                        onClick={() => {
                          setActiveDropdown(null);
                          setIsMobileMenuOpen(false);
                        }}
                        className={`nav-category-link inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-[13px] xl:text-[14px] tracking-wide font-bold capitalize transition-all duration-300 cursor-pointer no-underline border ${isActive
                          ? 'active text-[#15241B] font-extrabold bg-[#D4AF37] border-[#D4AF37] shadow-sm'
                          : 'text-[#15241B] hover:text-[#15241B] hover:bg-[#D4AF37] hover:border-[#D4AF37] border-transparent font-bold'
                        }`}
                      >
                        <span className="relative">
                          {cat.name}
                          <span className="category-underline" />
                        </span>
                        {hasSubcats && (
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#15241B]' : 'text-[#15241B] group-hover:rotate-180'
                            }`}
                          />
                        )}
                      </Link>

                      {hasSubcats && isOpen && (
                        <div className="absolute top-full left-0 pt-1.5 min-w-52 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                          <div className="bg-[#182C20] border border-[#2D4737] shadow-2xl rounded-xl py-2 overflow-hidden">
                            {subcats.map((subcat) => (
                              <Link
                                key={subcat.id}
                                to={`/category/${subcat.slug || subcat.id}`}
                                onClick={() => {
                                  setActiveDropdown(null);
                                  setIsMobileMenuOpen(false);
                                }}
                                className="block w-full text-left px-4 py-2 text-xs text-[#E4EFE7] hover:bg-[#223B2D] hover:text-[#D4AF37] transition no-underline capitalize"
                              >
                                {subcat.name}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}

                {hasOverflow && (
                  <li>
                    <button
                      type="button"
                      onClick={() => setIsExpanded(!isExpanded)}
                      className={`inline-flex items-center gap-1.5 text-xs tracking-wider font-semibold uppercase px-3.5 py-1.5 rounded-full transition-all duration-200 cursor-pointer border ${isExpanded
                        ? 'bg-[#D4AF37] text-stone-900 border-[#D4AF37] shadow-xs'
                        : 'bg-stone-200/70 text-stone-800 hover:text-stone-900 hover:bg-[#D4AF37] border-stone-300 hover:border-[#D4AF37]'
                      }`}
                    >
                      <span>{isExpanded ? 'Close' : 'View All'}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-stone-900' : 'text-stone-600'
                        }`}
                      />
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>

          {hasOverflow && (
            <div
              className={`absolute top-full left-0 w-full z-40 border-b border-[#2D4737] shadow-xl transition-all duration-300 ease-in-out ${isExpanded
                ? 'opacity-100 translate-y-0 pointer-events-auto visible'
                : 'opacity-0 -translate-y-2 pointer-events-none invisible'
              }`}
              style={{ backgroundColor: '#182C20' }}
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-bold tracking-wider text-[#D4AF37] uppercase">
                    More Categories
                  </span>
                  <span className="text-[11px] text-stone-400">
                    {overflowRow.length} additional curated collections
                  </span>
                </div>
                <div className="flex items-center justify-center gap-2.5 flex-wrap">
                  {overflowRow.map((cat) => {
                    const subcats = subcategoriesByParent[cat.id] || [];
                    const hasSubcats = subcats.length > 0;
                    const isActive = activeCategory === cat.slug || String(activeCategory) === String(cat.id);
                    const isOpen = activeDropdown === cat.id;

                    return (
                      <div
                        key={cat.id}
                        className="relative group"
                        onMouseEnter={() => hasSubcats && setActiveDropdown(cat.id)}
                        onMouseLeave={() => hasSubcats && setActiveDropdown(null)}
                      >
                        <Link
                          to={`/category/${cat.slug || cat.id}`}
                          onClick={() => {
                            setActiveDropdown(null);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`nav-category-link inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium tracking-wide capitalize transition-all duration-200 cursor-pointer no-underline border ${isActive
                            ? 'bg-[#D4AF37] text-stone-900 border-[#D4AF37] shadow-sm font-semibold'
                            : 'bg-[#223B2D] text-white border-[#2D4737] hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-stone-900 hover:shadow-xs'
                          }`}
                        >
                          <span className="font-medium relative">
                            {cat.name}
                          </span>
                          {hasSubcats && (
                            <ChevronDown
                              className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-stone-900' : 'text-[#8EA696] group-hover:rotate-180 group-hover:text-stone-900'
                              }`}
                            />
                          )}
                        </Link>

                        {hasSubcats && isOpen && (
                          <div className="absolute top-full left-0 pt-1.5 min-w-52 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                            <div className="bg-[#182C20] border border-[#2D4737] shadow-2xl rounded-xl py-2 overflow-hidden">
                              {subcats.map((subcat) => (
                                <Link
                                  key={subcat.id}
                                  to={`/category/${subcat.slug || subcat.id}`}
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    setIsMobileMenuOpen(false);
                                  }}
                                  className="block w-full text-left px-4 py-2 text-xs text-[#E4EFE7] hover:bg-[#223B2D] hover:text-[#D4AF37] transition no-underline capitalize"
                                >
                                  {subcat.name}
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </nav>
      </header>

      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-x-0 bottom-0 z-50 flex flex-col overflow-y-auto overscroll-contain border-t border-[#2D4737] px-4 pt-4 pb-6"
          style={{
            top: `${mobileMenuTop}px`,
            backgroundColor: '#182C20',
            WebkitOverflowScrolling: 'touch'
          }}
        >
          <div className="space-y-1 text-sm font-medium text-gray-200 shrink-0">
            {navbarCategories.map((cat) => {
              const subcats = subcategoriesByParent[cat.id] || [];
              const hasSubcats = subcats.length > 0;

              if (!hasSubcats) {
                return (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug || cat.id}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-left py-2 active:text-[#D4AF37] font-medium text-[#E4EFE7] capitalize no-underline transition-colors"
                  >
                    {cat.name}
                  </Link>
                );
              }

              return (
                <details key={cat.id} className="group">
                  <summary className="flex items-center justify-between py-2 cursor-pointer list-none font-medium text-[#E4EFE7] group-open:text-[#D4AF37] active:text-[#D4AF37] capitalize transition-colors select-none">
                    <span>{cat.name}</span>
                    <ChevronDown className="w-4 h-4 text-stone-400 group-open:text-[#D4AF37] group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="pl-4 pb-2 space-y-1.5 text-xs text-stone-300">
                    {subcats.map((subcat) => (
                      <Link
                        key={subcat.id}
                        to={`/category/${subcat.slug || subcat.id}`}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="block w-full text-left py-1 active:text-[#D4AF37] text-stone-300 capitalize no-underline"
                      >
                        {subcat.name}
                      </Link>
                    ))}
                  </div>
                </details>
              );
            })}

            <div className="pt-2 border-t border-[#2D4737] space-y-1">
              <Link
                to="/company-profile"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block w-full text-left py-2 active:text-[#D4AF37] font-semibold no-underline text-[#E4EFE7]"
              >
                Company's Profile
              </Link>
              <Link
                to="/contact"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block w-full text-left py-2 active:text-[#D4AF37] font-semibold no-underline text-[#E4EFE7]"
              >
                Contact Us
              </Link>
            </div>
          </div>

          <div className="mt-auto pt-8 shrink-0">
            <div className="rounded-xl bg-[#111D16] border border-[#2D4737] p-4 space-y-3.5">
              <h3 className="text-white font-serif text-base font-semibold tracking-wide m-0">
                Our Contacts
              </h3>

              <div className="space-y-3 text-xs leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span className="text-[#b0b0b0]">
                    Focal Point Industrial Area, Block E46, New Modi Enterprises, Patiala, Punjab 147001
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <a
                    href={`mailto:${storeSettings.support_email || STORE_INFO.email}`}
                    className="text-[#b0b0b0] active:text-[#D4AF37] no-underline break-all"
                  >
                    {storeSettings.support_email || STORE_INFO.email}
                  </a>
                </div>

                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <a
                    href={`tel:+91${storeSettings.bulk_enquiry_phone || STORE_INFO.phone}`}
                    className="text-[#b0b0b0] active:text-[#D4AF37] no-underline"
                  >
                    +91 {storeSettings.bulk_enquiry_phone || STORE_INFO.phone}
                  </a>
                </div>
              </div>

              <div className="pt-3 border-t border-[#2D4737]/70 flex items-center gap-3">
                <a
                  href={storeSettings.facebook_url || DEFAULT_SETTINGS.facebook_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="w-8 h-8 rounded-full bg-[#1C3024] border border-[#2D4737] text-gray-300 active:text-[#D4AF37] active:border-[#D4AF37] flex items-center justify-center no-underline"
                >
                  <i className="fa-brands fa-facebook-f text-sm"></i>
                </a>
                <a
                  href={storeSettings.instagram_url || DEFAULT_SETTINGS.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-8 h-8 rounded-full bg-[#1C3024] border border-[#2D4737] text-gray-300 active:text-[#D4AF37] active:border-[#D4AF37] flex items-center justify-center no-underline"
                >
                  <i className="fa-brands fa-instagram text-sm"></i>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {isMobileSearchOpen && (
        <div
          className="md:hidden fixed inset-0 z-[60] bg-black/50 backdrop-blur-[1px]"
          onClick={() => setIsMobileSearchOpen(false)}
        >
          <div
            className="w-full px-4 pt-4 pb-5 rounded-b-2xl shadow-2xl border-b-2 border-[#D4AF37]/45 bg-white animate-in slide-in-from-top-2 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-serif font-bold text-sm sm:text-base tracking-wide text-[#182C20]">
                What are you looking for?
              </span>
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen(false)}
                aria-label="Close search"
                className="w-8 h-8 -mr-1 rounded-full bg-transparent border-none cursor-pointer flex items-center justify-center transition-colors text-[#182C20] active:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center rounded-full border border-stone-300 focus-within:border-[#D4AF37] bg-stone-100/90 focus-within:bg-white px-4 py-2.5 gap-2 shadow-sm transition-colors"
            >
              <button
                type="submit"
                aria-label="Submit search"
                className="text-[#D4AF37] bg-transparent border-none p-0 cursor-pointer flex items-center shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
              <input
                type="text"
                autoFocus
                value={internalSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setInternalSearch(val);
                  if (setSearchQuery) setSearchQuery(val);
                }}
                placeholder="Search Gifts, Hampers, Occasions..."
                className="w-full bg-transparent font-sans text-xs sm:text-sm tracking-wide text-[#182C20] placeholder-stone-500 focus:outline-none"
              />
              {internalSearch && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="text-stone-400 active:text-[#182C20] bg-transparent border-none p-0 cursor-pointer flex items-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            {internalSearch.trim().length > 0 && (
              <div className="mt-3 bg-white border border-[#BACBBD] rounded-2xl shadow-xl overflow-hidden max-h-[55vh] overflow-y-auto">
                {isSearching ? (
                  <div className="p-4 text-center font-sans text-xs text-stone-500 flex items-center justify-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-[#1B7A43] border-t-transparent rounded-full animate-spin" />
                    Searching gifts...
                  </div>
                ) : suggestions.length > 0 ? (
                  <div>
                    <div className="px-4 py-2 bg-[#EAF2EC] border-b border-[#BACBBD]/40 flex items-center justify-between">
                      <span className="font-sans text-[11px] font-bold text-[#145E33] uppercase tracking-wider">
                        Products ({suggestions.length})
                      </span>
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="font-sans text-[11px] font-semibold text-[#145E33] bg-transparent border-none cursor-pointer flex items-center gap-1"
                      >
                        View all results <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <ul className="divide-y divide-stone-100 m-0 p-0 list-none">
                      {suggestions.map((prod) => (
                        <li key={prod.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectSuggestion(prod)}
                            className="w-full text-left px-4 py-2.5 flex items-center gap-3 active:bg-[#F2F7F3] bg-white border-none cursor-pointer"
                          >
                            <img
                              src={resolveImageUrl(prod.image || (Array.isArray(prod.images) ? prod.images[0] : null))}
                              alt={prod.title}
                              className="w-10 h-10 rounded-lg object-cover bg-stone-100 shrink-0 border border-stone-200"
                              onError={(e) => {
                                e.target.style.display = 'none';
                              }}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-sans text-xs font-semibold text-stone-900 truncate m-0">
                                {prod.title}
                              </p>
                              <p className="font-sans text-[11px] text-stone-500 truncate m-0">
                                {prod.category || 'Luxury Gift'}
                              </p>
                            </div>
                            <span className="font-sans text-xs font-bold text-[#145E33] shrink-0">
                              {prod.price || (prod.priceNum ? `₹${Number(prod.priceNum).toLocaleString('en-IN')}` : '')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="p-2.5 bg-stone-50 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="w-full py-2 rounded-lg bg-[#145E33] active:bg-[#0D4423] text-white font-sans text-xs font-semibold border-none cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        Search for "{internalSearch}" <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 text-center">
                    <p className="font-sans text-xs font-semibold text-stone-700 m-0">No gifts found for "{internalSearch}"</p>
                    <p className="font-sans text-[11px] text-stone-500 mt-1 mb-3">Try searching for keywords like "carry bags", "diwali", "hampers"</p>
                    <button
                      type="button"
                      onClick={handleSearchSubmit}
                      className="px-4 py-1.5 rounded-full bg-[#145E33] text-white font-sans text-xs font-semibold border-none cursor-pointer"
                    >
                      Browse All Categories
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
