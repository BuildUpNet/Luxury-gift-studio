import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from './FaIcons';
import { apiService } from '../services/api';
import resolveImageUrl from '../utils/image';
import { getCachedData, setCachedData, CACHE_KEYS } from '../utils/cache';

const HeroSlider = ({ onExploreClick }) => {
  const navigate = useNavigate();
  const [slides, setSlides] = useState(() => {
    const cached = getCachedData(CACHE_KEYS.HERO_SLIDES, null);
    if (Array.isArray(cached)) {
      return cached;
    }
    return [];
  });
  const [currentSlide, setCurrentSlide] = useState(0);
  const touchStartXRef = useRef(null);
  const touchEndXRef = useRef(null);

  // Fetch dynamic hero slides strictly from API
  useEffect(() => {
    let isMounted = true;
    async function loadSlides() {
      try {
        const res = await apiService.getHeroSlides();
        if (res?.success && isMounted) {
          const fetchedSlides = Array.isArray(res.slides) ? res.slides : [];
          setSlides(fetchedSlides);
          setCachedData(CACHE_KEYS.HERO_SLIDES, fetchedSlides);
        }
      } catch (err) {
        console.error('Failed to load hero slides for homepage slider:', err);
      }
    }

    loadSlides();

    return () => {
      isMounted = false;
    };
  }, []);

  // Auto-advance slides every 10 seconds
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setTimeout(() => {
      setCurrentSlide((prev) => (prev >= slides.length - 1 ? 0 : prev + 1));
    }, 10000);
    return () => clearTimeout(timer);
  }, [slides.length, currentSlide]);

  const handlePrev = () => {
    setCurrentSlide((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentSlide((prev) => (prev >= slides.length - 1 ? 0 : prev + 1));
  };

  const handleButtonClick = (slide) => {
    const link = slide.button_link || '#shop-now';

    if (link === '#build-hamper-section' || link.includes('build')) {
      const el = document.getElementById('build-hamper-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    if (link === '#shop-now' || link === '#shop-by-category-section') {
      if (onExploreClick) {
        onExploreClick();
        return;
      }
      const el = document.getElementById('shop-by-category-section') || document.querySelector('.product-grid-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    // React router navigation for internal routes like /category or /collections/...
    if (link.startsWith('/')) {
      navigate(link);
    } else if (link.startsWith('http')) {
      window.open(link, '_blank', 'noopener,noreferrer');
    } else {
      if (onExploreClick) onExploreClick();
    }
  };

  if (!slides || slides.length === 0) {
    return null;
  }

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchEndXRef.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (slides.length <= 1 || touchStartXRef.current === null || touchEndXRef.current === null) return;
    const diff = touchStartXRef.current - touchEndXRef.current;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  return (
    <div
      className="relative w-full h-[68vw] min-h-[250px] max-h-[330px] sm:max-h-none sm:h-[470px] md:h-[500px] lg:h-[520px] xl:h-[535px] overflow-hidden bg-[#0A101D] touch-pan-y"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {slides.map((slide, index) => {
        const isActive = index === currentSlide;
        const resolvedImage = resolveImageUrl(slide.image_url);

        return (
          <div
            key={slide.id || index}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isActive ? 'opacity-100 z-10 pointer-events-auto' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            <div className="absolute inset-0 overflow-hidden">
              <img
                key={`img-${slide.id}-${isActive}`}
                src={resolvedImage}
                alt={slide.heading}
                className={`w-full h-full object-cover object-center ${
                  isActive ? 'sm:hero-ken-burns' : 'scale-100'
                }`}
                loading={index === 0 ? 'eager' : 'lazy'}
                onError={(e) => {
                  e.currentTarget.src = '/images/gift_logo.jpeg';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/25 sm:from-black/85 sm:via-black/60 sm:to-black/35" />
            </div>

            <div className="relative h-full max-w-7xl mx-auto px-12 sm:px-16 lg:px-20 pt-4 pb-9 sm:py-8 lg:py-12 flex flex-col justify-center items-start text-white">
              {isActive && (
                <div key={`text-${slide.id}-${currentSlide}`} className="max-w-2xl space-y-1.5 sm:space-y-3.5 md:space-y-4">
                  {slide.tag_text && (
                    <span className="hero-stagger-1 inline-block text-[10px] sm:text-xs md:text-sm font-semibold tracking-widest text-[#E5A823] uppercase">
                      {slide.tag_text}
                    </span>
                  )}

                  <h1 className="hero-stagger-2 font-serif text-xl sm:text-3xl md:text-4xl lg:text-[46px] font-bold leading-snug sm:leading-[1.35] lg:leading-[1.38] tracking-tight text-white">
                    {slide.heading}
                  </h1>

                  {slide.subtext && (
                    <p className="hero-stagger-3 text-[11px] sm:text-sm md:text-base text-gray-200 leading-relaxed max-w-xl font-light line-clamp-2 sm:line-clamp-none">
                      {slide.subtext}
                    </p>
                  )}

                  <div className="hero-stagger-4 pt-1.5 sm:pt-3">
                    <button
                      onClick={() => handleButtonClick(slide)}
                      className="hero-luxury-cta inline-flex items-center justify-center px-5 py-2 sm:px-9 sm:py-3.5 rounded-full font-bold text-[11px] sm:text-xs md:text-sm tracking-widest uppercase cursor-pointer border-none"
                    >
                      {slide.button_text || 'GIFT NOW'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {slides.length > 1 && (
        <>
          <button
            onClick={handlePrev}
            className="hero-frosted-arrow absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center cursor-pointer shadow-lg"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            onClick={handleNext}
            className="hero-frosted-arrow absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center cursor-pointer shadow-lg"
            aria-label="Next slide"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <div className="absolute bottom-3 sm:bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {slides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                className={`h-2 transition-all duration-500 rounded-full cursor-pointer border-none p-0 ${
                  idx === currentSlide
                    ? 'w-10 bg-gradient-to-r from-[#C62828] to-[#E5A823] shadow-md shadow-red-900/40'
                    : 'w-2.5 bg-white/40 hover:bg-white/80'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default HeroSlider;
