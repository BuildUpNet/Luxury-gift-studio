import { getAdminToken, notifyAdminAuthExpired } from '../utils/adminAuthStorage';

// API Base URL dynamically resolved from environment variable with relative path fallback.
// In Vite dev mode or production build, when VITE_API_URL is omitted or empty, relative paths (e.g. /api/...)
// are used so Vite proxy (in dev) or same-origin Express / reverse proxy (in prod) handle requests seamlessly.
export const API_BASE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  (typeof process !== 'undefined' && process.env?.VITE_API_URL) ||
  ''
).replace(/\/+$/, '');

// Standardized API client with centralized error and status handling
export async function apiClient(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  // If token is stored, automatically attach Bearer auth header unless overridden
  const token = getAdminToken();
  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // If body is FormData, delete Content-Type so browser sets correct multipart boundaries
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  const response = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers
  });

  if ((response.status === 401 || response.status === 403) && !url.includes('/api/admin/login') && token) {
    notifyAdminAuthExpired();
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = { success: response.ok, message: response.statusText };
  }

  if (!response.ok) {
    const errorMsg = data?.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const API_ENDPOINTS = {
  // Categories
  CATEGORIES: '/api/categories',
  CATEGORIES_BY_ID: (id) => `/api/categories/${id}`,
  CATEGORIES_PRODUCTS: (id) => `/api/categories/${id}/products`,
  CATEGORIES_UPLOAD_IMAGE: '/api/categories/upload-image',
  CATEGORIES_REORDER: '/api/categories/reorder',

  // Products
  PRODUCTS: '/api/products',
  PRODUCTS_BY_ID: (id) => `/api/products/${id}`,

  // Upload
  UPLOAD: '/api/upload',
  UPLOAD_MULTIPLE: '/api/upload-multiple',

  // Admin Auth
  ADMIN_LOGIN: '/api/admin/login',
  ADMIN_REGISTER: '/api/admin/register',
  ADMIN_ME: '/api/admin/me',

  // Contact Us
  CONTACT: '/api/contact',

  // Gifting Banner & Inquiries
  GIFTING_BANNER: '/api/gifting-banner',
  ADMIN_GIFTING_BANNER: '/api/admin/gifting-banner',
  GIFTING_INQUIRIES: '/api/gifting-inquiries',
  ADMIN_GIFTING_INQUIRIES: '/api/admin/gifting-inquiries',
  ADMIN_GIFTING_INQUIRY_STATUS: (id) => `/api/admin/gifting-inquiries/${id}/status`,
  ADMIN_GIFTING_INQUIRY_BY_ID: (id) => `/api/admin/gifting-inquiries/${id}`,

  // Testimonials
  TESTIMONIALS: '/api/testimonials',
  TESTIMONIALS_BY_ID: (id) => `/api/testimonials/${id}`,

  // Store Settings (Social links, contact info)
  SETTINGS: '/api/settings',

  // Hero Slides
  HERO_SLIDES: '/api/hero-slides',
  HERO_SLIDE_BY_ID: (id) => `/api/hero-slides/${id}`,
  HERO_SLIDES_REORDER: '/api/hero-slides/reorder',

  // Newsletter Subscription
  SUBSCRIBE: '/api/subscribe',

  // Occasions
  OCCASIONS: '/api/occasions',
  OCCASIONS_BY_ID: (id) => `/api/occasions/${id}`,
  OCCASIONS_ASSIGN_PRODUCTS: (id) => `/api/occasions/${id}/assign-products`,
  OCCASIONS_REORDER: '/api/occasions/reorder',

  // Feature Cards (Marquee / Trust Badges)
  FEATURE_CARDS: '/api/feature-cards',
  FEATURE_CARDS_ADMIN: '/api/feature-cards/admin/all',
  FEATURE_CARDS_SETTINGS: '/api/feature-cards/admin/settings',
  FEATURE_CARD_BY_ID: (id) => `/api/feature-cards/${id}`
};

// Convenient API service wrappers
export const apiService = {
  // Hero Slides
  getHeroSlides: () => apiClient(API_ENDPOINTS.HERO_SLIDES),
  getHeroSlideById: (id) => apiClient(API_ENDPOINTS.HERO_SLIDE_BY_ID(id)),
  createHeroSlide: (data) => apiClient(API_ENDPOINTS.HERO_SLIDES, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateHeroSlide: (id, data) => apiClient(API_ENDPOINTS.HERO_SLIDE_BY_ID(id), {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  deleteHeroSlide: (id) => apiClient(API_ENDPOINTS.HERO_SLIDE_BY_ID(id), {
    method: 'DELETE'
  }),
  reorderHeroSlides: (order) => apiClient(API_ENDPOINTS.HERO_SLIDES_REORDER, {
    method: 'POST',
    body: JSON.stringify({ order })
  }),

  // Store Settings
  getSettings: () => apiClient(API_ENDPOINTS.SETTINGS),
  updateSettings: (data) => apiClient(API_ENDPOINTS.SETTINGS, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // Testimonials
  getTestimonials: (params = {}) => {
    const searchParams = new URLSearchParams();
    if (params.limit) searchParams.append('limit', params.limit);
    if (params.minRating) searchParams.append('minRating', params.minRating);
    if (params.featured !== undefined) searchParams.append('featured', params.featured);
    const queryString = searchParams.toString();
    return apiClient(`${API_ENDPOINTS.TESTIMONIALS}${queryString ? `?${queryString}` : ''}`, {
      cache: 'no-store'
    });
  },
  getTestimonialById: (id) => apiClient(API_ENDPOINTS.TESTIMONIALS_BY_ID(id), {
    cache: 'no-store'
  }),
  createTestimonial: (data) => apiClient(API_ENDPOINTS.TESTIMONIALS, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateTestimonial: (id, data) => apiClient(API_ENDPOINTS.TESTIMONIALS_BY_ID(id), {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  deleteTestimonial: (id) => apiClient(API_ENDPOINTS.TESTIMONIALS_BY_ID(id), {
    method: 'DELETE'
  }),
  getTestimonialsSettings: () => apiClient('/api/testimonials/settings/all', {
    cache: 'no-store'
  }),
  updateTestimonialsSettings: (data) => apiClient('/api/testimonials/settings/all', {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // Gifting Banner
  getGiftingBanner: () => apiClient(API_ENDPOINTS.GIFTING_BANNER, {
    cache: 'no-store'
  }),
  updateGiftingBanner: (body) => apiClient(API_ENDPOINTS.ADMIN_GIFTING_BANNER, {
    method: 'PUT',
    body: body instanceof FormData ? body : JSON.stringify(body)
  }),

  // Gifting Inquiries
  submitGiftingInquiry: (data) => apiClient(API_ENDPOINTS.GIFTING_INQUIRIES, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  getAdminGiftingInquiries: (params = {}) => {
    const searchParams = new URLSearchParams();
    if (params.search) searchParams.append('search', params.search);
    if (params.status) searchParams.append('status', params.status);
    if (params.gifting_type) searchParams.append('gifting_type', params.gifting_type);
    const queryString = searchParams.toString();
    return apiClient(`${API_ENDPOINTS.ADMIN_GIFTING_INQUIRIES}${queryString ? `?${queryString}` : ''}`);
  },
  updateGiftingInquiryStatus: (id, status, notes) => apiClient(API_ENDPOINTS.ADMIN_GIFTING_INQUIRY_STATUS(id), {
    method: 'PATCH',
    body: JSON.stringify({ status, notes })
  }),
  deleteGiftingInquiry: (id) => apiClient(API_ENDPOINTS.ADMIN_GIFTING_INQUIRY_BY_ID(id), {
    method: 'DELETE'
  }),

  // Categories
  getCategories: () => apiClient(API_ENDPOINTS.CATEGORIES),
  getCategoryById: (id) => apiClient(API_ENDPOINTS.CATEGORIES_BY_ID(id)),
  getCategoryBySlug: (slug) => apiClient(API_ENDPOINTS.CATEGORIES_BY_ID(slug)),
  getCategoryProducts: (idOrSlug) => apiClient(API_ENDPOINTS.CATEGORIES_PRODUCTS(idOrSlug)),
  createCategory: (catData) => apiClient(API_ENDPOINTS.CATEGORIES, { method: 'POST', body: JSON.stringify(catData) }),
  updateCategory: (id, catData) => apiClient(API_ENDPOINTS.CATEGORIES_BY_ID(id), { method: 'PUT', body: JSON.stringify(catData) }),
  deleteCategory: (id) => apiClient(API_ENDPOINTS.CATEGORIES_BY_ID(id), { method: 'DELETE' }),
  reorderCategories: (order) => apiClient(API_ENDPOINTS.CATEGORIES_REORDER, { method: 'POST', body: JSON.stringify({ order }) }),
  uploadCategoryImage: (formData) => apiClient(API_ENDPOINTS.CATEGORIES_UPLOAD_IMAGE, { method: 'POST', body: formData }),

  // Products
  getProducts: (params) => {
    if (typeof params === 'string') {
      return apiClient(params ? `${API_ENDPOINTS.PRODUCTS}?category=${encodeURIComponent(params)}` : API_ENDPOINTS.PRODUCTS);
    }
    if (params && typeof params === 'object') {
      const sp = new URLSearchParams();
      if (params.category) sp.append('category', params.category);
      if (params.occasion) sp.append('occasion', params.occasion);
      if (params.search) sp.append('search', params.search);
      const qs = sp.toString();
      return apiClient(`${API_ENDPOINTS.PRODUCTS}${qs ? `?${qs}` : ''}`);
    }
    return apiClient(API_ENDPOINTS.PRODUCTS);
  },
  getProductById: (id) => apiClient(API_ENDPOINTS.PRODUCTS_BY_ID(id)),
  createProduct: (productData) => apiClient(API_ENDPOINTS.PRODUCTS, { method: 'POST', body: JSON.stringify(productData) }),
  updateProduct: (id, productData) => apiClient(API_ENDPOINTS.PRODUCTS_BY_ID(id), { method: 'PUT', body: JSON.stringify(productData) }),
  deleteProduct: (id) => apiClient(API_ENDPOINTS.PRODUCTS_BY_ID(id), { method: 'DELETE' }),

  // Contact
  submitContact: (data) => apiClient(API_ENDPOINTS.CONTACT, { method: 'POST', body: JSON.stringify(data) }),

  // Newsletter Subscription
  subscribeNewsletter: (email) => apiClient(API_ENDPOINTS.SUBSCRIBE, {
    method: 'POST',
    body: JSON.stringify({ email })
  }),

  // Occasions
  getOccasions: () => apiClient(API_ENDPOINTS.OCCASIONS),
  getOccasionByIdOrSlug: (idOrSlug) => apiClient(API_ENDPOINTS.OCCASIONS_BY_ID(idOrSlug)),
  createOccasion: (data) => apiClient(API_ENDPOINTS.OCCASIONS, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateOccasion: (id, data) => apiClient(API_ENDPOINTS.OCCASIONS_BY_ID(id), {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  deleteOccasion: (id) => apiClient(API_ENDPOINTS.OCCASIONS_BY_ID(id), {
    method: 'DELETE'
  }),
  assignProductsToOccasion: (id, product_ids) => apiClient(API_ENDPOINTS.OCCASIONS_ASSIGN_PRODUCTS(id), {
    method: 'POST',
    body: JSON.stringify({ product_ids })
  }),
  reorderOccasions: (order) => apiClient(API_ENDPOINTS.OCCASIONS_REORDER, {
    method: 'POST',
    body: JSON.stringify({ order })
  }),

  // Feature Cards (Marquee / Highlights)
  getFeatureCards: () => apiClient(API_ENDPOINTS.FEATURE_CARDS),
  getAdminFeatureCards: () => apiClient(API_ENDPOINTS.FEATURE_CARDS_ADMIN),
  updateMarqueeSettings: (data) => apiClient(API_ENDPOINTS.FEATURE_CARDS_SETTINGS, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  createFeatureCard: (data) => apiClient(API_ENDPOINTS.FEATURE_CARDS, {
    method: 'POST',
    body: data instanceof FormData ? data : JSON.stringify(data)
  }),
  updateFeatureCard: (id, data) => apiClient(API_ENDPOINTS.FEATURE_CARD_BY_ID(id), {
    method: 'PUT',
    body: data instanceof FormData ? data : JSON.stringify(data)
  }),
  deleteFeatureCard: (id) => apiClient(API_ENDPOINTS.FEATURE_CARD_BY_ID(id), {
    method: 'DELETE'
  }),

  // Auth
  adminLogin: (credentials) => apiClient(API_ENDPOINTS.ADMIN_LOGIN, { method: 'POST', body: JSON.stringify(credentials) }),
  adminMe: () => apiClient(API_ENDPOINTS.ADMIN_ME),

  // Upload
  uploadImage: (formData) => apiClient(API_ENDPOINTS.UPLOAD, { method: 'POST', body: formData }),
  uploadMultipleImages: (formData) => apiClient(API_ENDPOINTS.UPLOAD_MULTIPLE, { method: 'POST', body: formData })
};

export default apiService;
