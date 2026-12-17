import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  CheckCircle2
} from './FaIcons';
import { apiService } from '../services/api';
import resolveImageUrl from '../utils/image';
import { getCachedData, setCachedData, CACHE_KEYS } from '../utils/cache';

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState(() => {
    const cached = getCachedData(CACHE_KEYS.TESTIMONIALS, null);
    return Array.isArray(cached) ? cached : [];
  });
  const [totalCount, setTotalCount] = useState(() => {
    const cached = getCachedData(CACHE_KEYS.TESTIMONIALS, null);
    return Array.isArray(cached) ? cached.length : 0;
  });
  const [virtualIndex, setVirtualIndex] = useState(0);
  const [hoveredSlotPos, setHoveredSlotPos] = useState(null);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);

  const touchStartXRef = useRef(null);
  const touchEndXRef = useRef(null);
  const autoPlayTimerRef = useRef(null);
  const manualPauseTimerRef = useRef(null);

  // Resize listener for responsive mobile vs full-screen view
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load Featured Testimonials from Backend API & keep synced on tab focus
  useEffect(() => {
    let isMounted = true;
    async function loadTestimonials() {
      try {
        const res = await apiService.getTestimonials({ featured: 1 });
        if (res?.success && Array.isArray(res.testimonials) && isMounted) {
          setTestimonials(res.testimonials);
          setVirtualIndex((prev) => (res.testimonials.length > 0 ? prev : 0));
          setTotalCount(
            res.total_count !== undefined ? Number(res.total_count) : res.testimonials.length
          );
          setCachedData(CACHE_KEYS.TESTIMONIALS, res.testimonials);
        }
      } catch (err) {
        console.error('Failed to load testimonials:', err);
      }
    }
    loadTestimonials();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadTestimonials();
      }
    };
    window.addEventListener('focus', loadTestimonials);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      isMounted = false;
      window.removeEventListener('focus', loadTestimonials);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const total = testimonials.length;

  const pauseAutoPlayTemporarily = useCallback(() => {
    setIsManualPaused(true);
    if (autoPlayTimerRef.current) {
      clearInterval(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    if (manualPauseTimerRef.current) {
      clearTimeout(manualPauseTimerRef.current);
    }
    manualPauseTimerRef.current = setTimeout(() => {
      setIsManualPaused(false);
    }, 8000);
  }, []);

  useEffect(() => {
    return () => {
      if (manualPauseTimerRef.current) clearTimeout(manualPauseTimerRef.current);
    };
  }, []);

  const nextSlide = useCallback((isManual = false) => {
    if (total <= 1) return;
    if (isManual) pauseAutoPlayTemporarily();
    setVirtualIndex((prev) => prev + 1);
  }, [total, pauseAutoPlayTemporarily]);

  const prevSlide = useCallback((isManual = false) => {
    if (total <= 1) return;
    if (isManual) pauseAutoPlayTemporarily();
    setVirtualIndex((prev) => prev - 1);
  }, [total, pauseAutoPlayTemporarily]);

  // Auto-play Slider (slides every 4s only when user is not hovering, dragging, or manually navigating)
  useEffect(() => {
    if (total <= 1) return;
    if (hoveredSlotPos !== null || isCarouselHovered || isManualPaused || isDragging) {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
      return;
    }

    autoPlayTimerRef.current = setInterval(() => {
      setVirtualIndex((prev) => prev + 1);
    }, 4000);

    return () => {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [total, hoveredSlotPos, isCarouselHovered, isManualPaused, isDragging]);

  // Touch Swipe handlers with live horizontal drag feedback
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchEndXRef.current = e.touches[0].clientX;
    setIsDragging(true);
    setDragOffsetX(0);
  };

  const handleTouchMove = (e) => {
    if (touchStartXRef.current === null) return;
    const currentX = e.touches[0].clientX;
    touchEndXRef.current = currentX;
    setDragOffsetX(currentX - touchStartXRef.current);
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current !== null && touchEndXRef.current !== null) {
      const diff = touchStartXRef.current - touchEndXRef.current;
      if (Math.abs(diff) > 40) {
        if (diff > 0) {
          nextSlide(true);
        } else {
          prevSlide(true);
        }
      }
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
    setIsDragging(false);
    setDragOffsetX(0);
  };

  if (total === 0) return null;

  const safeActiveIndex = ((virtualIndex % total) + total) % total;

  const goToSlide = (targetIdx) => {
    if (total <= 1) return;
    pauseAutoPlayTemporarily();
    let delta = targetIdx - safeActiveIndex;
    if (delta > total / 2) delta -= total;
    if (delta < -total / 2) delta += total;
    if (delta !== 0) {
      setVirtualIndex((prev) => prev + delta);
    }
  };

  const mobileOffsets = total === 1 ? [0] : [-1, 0, 1];
  const desktopOffsets = total === 1 ? [0] : total === 2 ? [-1, 0, 1, 2] : [-2, -1, 0, 1, 2];

  return (
    <section
      className="w-full py-14 sm:py-20 overflow-hidden relative select-none"
      style={{
        backgroundColor: '#15241B',
        borderTop: '1px solid #2D4737',
        borderBottom: '1px solid #2D4737'
      }}
    >
      {/* Luxury ambient glows */}
      <div className="absolute inset-0 bg-radial from-[#D4AF37]/5 via-transparent to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#182C20]/40 via-transparent to-[#111D16]/40 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Header Section */}
        <div className="text-center mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1C3024] border border-[#2D4737] text-xs font-semibold tracking-wider uppercase mb-3 shadow-xs">
            <span className="w-5 h-5 rounded-full bg-[#8B2635] text-white text-[10px] font-bold flex items-center justify-center">
              ★
            </span>
            <span className="text-[#D4AF37] tracking-widest font-bold text-[11px]">THEY TRUSTED US</span>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            We are very happy because we have happy customers.
          </h2>

          <p className="mt-2.5 text-stone-300 text-xs sm:text-sm md:text-base max-w-xl mx-auto leading-relaxed">
            Discover verified testimonials and reviews from clients and corporate leaders who celebrated with our bespoke hampers.
          </p>
        </div>

        {/* Carousel Slider */}
        <div
          className="relative max-w-5xl mx-auto px-2 sm:px-10 touch-pan-y"
          onMouseEnter={() => setIsCarouselHovered(true)}
          onMouseLeave={() => {
            setIsCarouselHovered(false);
            setHoveredSlotPos(null);
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >

          {/* Navigation Controls: Left Arrow */}
          {total > 1 && (
            <button
              type="button"
              onClick={() => prevSlide(true)}
              className="absolute -left-2 sm:-left-4 md:-left-6 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1C3024] border border-[#2D4737] hover:border-[#D4AF37] hover:bg-[#D4AF37] text-white hover:text-stone-950 shadow-2xl flex items-center justify-center transition-all duration-300 cursor-pointer hover:scale-110 active:scale-95"
              aria-label="Previous review"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Navigation Controls: Right Arrow */}
          {total > 1 && (
            <button
              type="button"
              onClick={() => nextSlide(true)}
              className="absolute -right-2 sm:-right-4 md:-right-6 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1C3024] border border-[#2D4737] hover:border-[#D4AF37] hover:bg-[#D4AF37] text-white hover:text-stone-950 shadow-2xl flex items-center justify-center transition-all duration-300 cursor-pointer hover:scale-110 active:scale-95"
              aria-label="Next review"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* ============================================================== */}
          {/* MOBILE VIEW: Real Horizontal Sliding Single-Card Track (<640px) */}
          {/* ============================================================== */}
          {isMobile ? (
            <div className="relative h-[380px] flex items-center justify-center overflow-hidden px-2">
              {mobileOffsets.map((offset) => {
                const slotPos = virtualIndex + offset;
                const itemIndex = ((slotPos % total) + total) % total;
                const card = testimonials[itemIndex];
                const isCenter = offset === 0;

                return (
                  <div
                    key={slotPos}
                    style={{
                      transform: `translateX(calc(${offset * 108}% + ${dragOffsetX}px)) scale(${isCenter ? 1 : 0.94})`,
                      willChange: 'transform, opacity',
                      transition: isDragging
                        ? 'none'
                        : 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                    className={`absolute w-[min(320px,calc(100%-16px))] min-h-[340px] bg-white rounded-2xl p-6 flex flex-col justify-between shadow-[0_16px_36px_rgba(0,0,0,0.4)] border-2 border-[#D4AF37] ${
                      isCenter ? 'opacity-100 z-20 pointer-events-auto' : 'opacity-0 z-10 pointer-events-none'
                    }`}
                  >
                    <div>
                      <div className="h-16 flex items-center justify-center mb-3">
                        <img
                          src={card.product_image_url ? resolveImageUrl(card.product_image_url) : '/images/modi_logo_transparent.png'}
                          alt={card.company_name || `${card.customer_name} Gift`}
                          className="max-h-16 max-w-[180px] w-auto h-auto object-contain rounded-lg shadow-2xs"
                          onError={(e) => {
                            e.currentTarget.src = '/images/modi_logo_transparent.png';
                          }}
                        />
                      </div>

                      <div className="font-serif text-4xl font-black text-stone-800 leading-none mb-2 select-none">
                        “
                      </div>

                      <p className="text-stone-700 text-xs leading-relaxed font-normal text-left m-0">
                        {card.review_text}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-100 flex items-center gap-3 mt-4">
                      {card.avatar_url ? (
                        <img
                          src={resolveImageUrl(card.avatar_url)}
                          alt={card.customer_name}
                          className="w-10 h-10 rounded-full object-cover border border-stone-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#182C20] text-[#D4AF37] border border-[#D4AF37]/50 flex items-center justify-center font-serif font-bold text-xs shrink-0">
                          {card.customer_name ? card.customer_name.substring(0, 2).toUpperCase() : 'MC'}
                        </div>
                      )}

                      <div className="min-w-0 flex-1 text-left">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-xs text-stone-900 truncate leading-snug m-0">
                            {card.customer_name}
                          </h4>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        </div>
                        <p className="text-[11px] text-stone-400 font-medium truncate mt-0.5 m-0">
                          {card.designation || (card.occasion && card.city ? `${card.occasion} • ${card.city}` : card.occasion || card.city || 'Verified Buyer')}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ============================================================== */
            /* FULL SCREEN / DESKTOP VIEW: Sliding 3-Card Overlapping Stage */
            /* ============================================================== */
            <div className="relative h-[400px] sm:h-[430px] pt-8 pb-4 flex items-center justify-center">
              {desktopOffsets.map((offset) => {
                const slotPos = virtualIndex + offset;
                const itemIndex = ((slotPos % total) + total) % total;
                const item = testimonials[itemIndex];

                const name = item.customer_name || 'Valued Client';
                const company = item.company_name;
                const role = item.designation || (item.occasion && item.city ? `${item.occasion} • ${item.city}` : item.occasion || item.city || 'Verified Buyer');
                const quote = item.review_text || '';
                const avatar = item.avatar_url ? resolveImageUrl(item.avatar_url) : null;
                const brandLogo = item.product_image_url ? resolveImageUrl(item.product_image_url) : '/images/modi_logo_transparent.png';

                const isVisible =
                  total === 1
                    ? offset === 0
                    : total === 2
                      ? offset === 0 || offset === 1
                      : offset >= -1 && offset <= 1;

                const isCenter = offset === 0;
                const isCardHovered = isCenter && hoveredSlotPos === slotPos;
                const isElevated = isVisible && isCenter;

                const zIndexClass = !isVisible ? 'z-0' : isCardHovered ? 'z-30' : isCenter ? 'z-20' : 'z-10';

                let paddingClasses = 'p-6 sm:p-7';
                if (offset === 1) {
                  paddingClasses = 'py-6 sm:py-7 pl-7 sm:pl-8 pr-6 sm:pr-7';
                }

                const translateXPercent = total === 2 ? (offset - 0.5) * 93 : offset * 93;
                const translateY = isElevated ? '-24px' : '0px';
                const scale = !isVisible ? 0.88 : isElevated ? 1.05 : 0.95;

                return (
                  <div
                    key={slotPos}
                    onClick={() => {
                      if (!isCenter && isVisible) {
                        pauseAutoPlayTemporarily();
                        setVirtualIndex(slotPos);
                      }
                    }}
                    onMouseEnter={() => {
                      if (isVisible && isCenter) setHoveredSlotPos(slotPos);
                    }}
                    onMouseLeave={() => {
                      if (isCenter) setHoveredSlotPos(null);
                    }}
                    style={{
                      transform: `translateX(calc(${translateXPercent}% + ${dragOffsetX}px)) translateY(${translateY}) scale(${scale})`,
                      willChange: 'transform, opacity',
                      transition: isDragging
                        ? 'none'
                        : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 450ms ease, border-color 450ms ease'
                    }}
                    className={`
                      absolute
                      w-[clamp(220px,31vw,360px)]
                      min-h-[320px] sm:min-h-[350px]
                      bg-white rounded-xl sm:rounded-2xl
                      ${paddingClasses}
                      flex flex-col justify-between
                      select-none
                      ${zIndexClass}
                      ${!isVisible
                        ? 'opacity-0 pointer-events-none border border-stone-200/90'
                        : isElevated
                          ? 'opacity-100 cursor-pointer shadow-[0_24px_50px_-12px_rgba(0,0,0,0.5)] border-2 border-[#D4AF37]'
                          : 'opacity-90 hover:opacity-100 cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.18)] border border-stone-200/90'
                      }
                    `}
                  >
                    {/* Card Top: Gift Hamper Photo or Brand Logo */}
                    <div>
                      <div className="h-16 sm:h-20 flex items-center justify-center mb-3">
                        <img
                          src={brandLogo}
                          alt={company || `${name} Hamper`}
                          className="max-h-16 sm:max-h-20 max-w-[180px] sm:max-w-[200px] w-auto h-auto object-contain rounded-lg transition-transform duration-300 hover:scale-105"
                          onError={(e) => {
                            e.currentTarget.src = '/images/modi_logo_transparent.png';
                          }}
                        />
                      </div>

                      {/* Opening Double Quote Mark */}
                      <div className="font-serif text-4xl sm:text-5xl font-black text-stone-800 leading-none mb-2 select-none">
                        “
                      </div>

                      {/* Review Body Text */}
                      <p className="text-stone-600 text-xs sm:text-sm leading-relaxed font-normal text-left m-0 line-clamp-4">
                        {quote}
                      </p>
                    </div>

                    {/* Card Bottom: Customer Avatar, Name & Designation */}
                    <div className="pt-4 border-t border-stone-100 flex items-center gap-3 mt-5">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={name}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border border-stone-200 shrink-0 shadow-xs"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#182C20] text-[#D4AF37] border border-[#D4AF37]/50 flex items-center justify-center font-serif font-bold text-xs shrink-0 shadow-xs">
                          {name ? name.substring(0, 2).toUpperCase() : 'MC'}
                        </div>
                      )}

                      <div className="min-w-0 flex-1 text-left">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-xs sm:text-sm text-stone-900 truncate leading-snug m-0">
                            {name}
                          </h4>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" title="Verified Customer" />
                        </div>
                        <p className="text-[11px] text-stone-400 font-medium truncate mt-0.5 m-0">
                          {role}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Dot Indicators */}
          {total > 1 && (
            <div className="flex items-center justify-center gap-2 mt-5 sm:mt-6">
              {testimonials.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className="p-1 border-none bg-transparent cursor-pointer transition-all duration-300"
                  aria-label={`Go to slide ${idx + 1}`}
                >
                  <span
                    className="block rounded-full transition-all duration-300"
                    style={{
                      height: '6px',
                      width: safeActiveIndex === idx ? '24px' : '6px',
                      backgroundColor: safeActiveIndex === idx ? '#D4AF37' : '#2D4737'
                    }}
                  />
                </button>
              ))}
            </div>
          )}

        </div>

        {/* Bottom Call To Action: "Show All Reviews ->" */}
        <div className="mt-8 sm:mt-10 text-center">
          <Link
            to="/testimonials"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-300 no-underline group"
            style={{ backgroundColor: '#8B2635' }}
          >
            <span>
              Show All Reviews {totalCount > 0 && `(${totalCount})`}
            </span>
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>

      </div>
    </section>
  );
}
