import axios from 'axios';
import base_url from './base_urls';

const api = axios.create({
  baseURL: base_url,
  timeout: 15000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('adminToken') || localStorage.getItem('parentToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!currentPath.includes('/parent-dashboard') && !currentPath.includes('/parent/dashboard')) {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('parentToken');
        localStorage.removeItem('userRole');
        window.location.href = '/';
      }
      console.warn('⚠️ 401 Unauthorized - continuing without redirect');
    }
    return Promise.reject(error);
  }
);

// ============ LOCAL STORAGE FALLBACKS ============
const LOCATIONS_STORAGE_KEY = 'settingsLocations';

function getLocalLocations() {
  try {
    const stored = localStorage.getItem(LOCATIONS_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      const list = Array.isArray(parsed) ? parsed : [];
      return {
        success: true,
        data: list,
        count: list.length,
        source: 'localStorage'
      };
    }
  } catch (error) {
    console.error('Error reading locations from localStorage:', error);
  }
  return { success: true, data: [], count: 0, source: 'localStorage' };
}

function saveLocalLocations(locations) {
  try {
    localStorage.setItem(LOCATIONS_STORAGE_KEY, JSON.stringify(locations));
  } catch (error) {
    console.error('Error saving locations to localStorage:', error);
  }
}

// Normalize backend location (uses `id`) to frontend shape (also expose `_id`)
function normalizeLocation(loc) {
  if (!loc) return null;
  return {
    ...loc,
    _id: loc._id || loc.id,
    id: loc.id || loc._id,
    isVisible: loc.isVisible !== false,
  };
}

function normalizeList(list) {
  return (Array.isArray(list) ? list : []).map(normalizeLocation).filter(Boolean);
}

const settingsApi = {
  // ============ PUBLIC ============

  // Get all locations (optionally only visible ones for public dropdowns)
  getLocations: async (options = {}) => {
    const { visibleOnly = false } = options;
    try {
      const params = visibleOnly ? { visibleOnly: 'true' } : {};
      const response = await api.get('/locations', { params });

      if (response.data && response.data.success) {
        const list = normalizeList(response.data.data);
        // Only cache full list (don't overwrite with filtered list)
        if (!visibleOnly) {
          saveLocalLocations(list);
        }
        return {
          ...response.data,
          data: list,
          count: list.length
        };
      }

      // Fallback: try local cache
      const local = getLocalLocations();
      if (visibleOnly) {
        const filtered = local.data.filter(l => l.isVisible !== false);
        return { ...local, data: filtered, count: filtered.length };
      }
      return local;
    } catch (error) {
      console.warn('⚠️ getLocations failed, using localStorage fallback');
      const local = getLocalLocations();
      if (visibleOnly) {
        const filtered = local.data.filter(l => l.isVisible !== false);
        return { ...local, data: filtered, count: filtered.length };
      }
      return local;
    }
  },

  // Get single location
  getLocationById: async (id) => {
    try {
      const response = await api.get(`/locations/${id}`);
      if (response.data && response.data.success) {
        return {
          ...response.data,
          data: normalizeLocation(response.data.data)
        };
      }
      return { success: false, data: null };
    } catch (error) {
      // Fallback to local cache
      const local = getLocalLocations();
      const found = local.data.find(l => l._id === id || l.id === id);
      if (found) {
        return { success: true, data: found, source: 'localStorage' };
      }
      console.error('Get location by id error:', error);
      return { success: false, data: null };
    }
  },

  // ============ ADMIN ============

  // Get all locations (admin)
  getAllLocations: async () => {
    try {
      const response = await api.get('/admin/locations');
      if (response.data && response.data.success) {
        const list = normalizeList(response.data.data);
        saveLocalLocations(list);
        return {
          ...response.data,
          data: list,
          count: list.length
        };
      }
      return getLocalLocations();
    } catch (error) {
      console.warn('⚠️ getAllLocations failed, using localStorage fallback');
      return getLocalLocations();
    }
  },

  // Add new location
  addLocation: async (name) => {
    try {
      const response = await api.post('/admin/locations', { name });
      if (response.data && response.data.success) {
        const added = normalizeLocation(response.data.data);
        // Update local cache
        const local = getLocalLocations();
        const exists = local.data.some(
          l => l._id === added._id
        );
        if (!exists) {
          saveLocalLocations([...local.data, added]);
        }
        return {
          ...response.data,
          data: added
        };
      }
      return response.data;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.response?.data?.errors?.[0] ||
        error.message ||
        'Failed to add location';

      // Local fallback (only if it's a network/timeout error, not a validation error)
      if (!error.response || error.response.status >= 500) {
        const local = getLocalLocations();
        const duplicate = local.data.some(
          l => l.name && l.name.toLowerCase() === (name || '').trim().toLowerCase()
        );
        if (duplicate) {
          return { success: false, message: `Location "${name}" already exists` };
        }
        const newLoc = {
          _id: `local_${Date.now()}`,
          id: `local_${Date.now()}`,
          name: (name || '').trim(),
          isVisible: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        saveLocalLocations([...local.data, newLoc]);
        return {
          success: true,
          message: 'Location added locally',
          data: newLoc,
          source: 'localStorage'
        };
      }

      console.error('Add location error:', error);
      return { success: false, message };
    }
  },

  // Update location name
  updateLocation: async (id, name) => {
    try {
      const response = await api.put(`/admin/locations/${id}`, { name });
      if (response.data && response.data.success) {
        const updated = normalizeLocation(response.data.data);
        // Update local cache
        const local = getLocalLocations();
        const next = local.data.map(l =>
          (l._id === id || l.id === id) ? { ...l, ...updated } : l
        );
        saveLocalLocations(next);
        return {
          ...response.data,
          data: updated
        };
      }
      return response.data;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.response?.data?.errors?.[0] ||
        error.message ||
        'Failed to update location';

      // Local fallback
      if (!error.response || error.response.status >= 500) {
        const local = getLocalLocations();
        const next = local.data.map(l =>
          (l._id === id || l.id === id)
            ? { ...l, name: (name || '').trim(), updatedAt: new Date().toISOString() }
            : l
        );
        saveLocalLocations(next);
        return { success: true, message: 'Location updated locally', data: next.find(l => l._id === id), source: 'localStorage' };
      }

      console.error('Update location error:', error);
      return { success: false, message };
    }
  },

  // Toggle visibility (hide / show)
  toggleLocationVisibility: async (id) => {
    try {
      const response = await api.patch(`/admin/locations/${id}/toggle-visibility`);
      if (response.data && response.data.success) {
        const updated = normalizeLocation(response.data.data);
        const local = getLocalLocations();
        const next = local.data.map(l =>
          (l._id === id || l.id === id)
            ? { ...l, isVisible: updated.isVisible, updatedAt: updated.updatedAt }
            : l
        );
        saveLocalLocations(next);
        return {
          ...response.data,
          data: updated
        };
      }
      return response.data;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Failed to toggle visibility';

      // Local fallback
      if (!error.response || error.response.status >= 500) {
        const local = getLocalLocations();
        let newVisibility = null;
        const next = local.data.map(l => {
          if (l._id === id || l.id === id) {
            newVisibility = !(l.isVisible !== false);
            return { ...l, isVisible: newVisibility, updatedAt: new Date().toISOString() };
          }
          return l;
        });
        saveLocalLocations(next);
        return {
          success: true,
          message: newVisibility ? 'Location is now visible' : 'Location hidden',
          data: next.find(l => l._id === id),
          source: 'localStorage'
        };
      }

      console.error('Toggle visibility error:', error);
      return { success: false, message };
    }
  },

  // Delete location
  deleteLocation: async (id) => {
    try {
      const response = await api.delete(`/admin/locations/${id}`);
      if (response.data && response.data.success) {
        const local = getLocalLocations();
        const next = local.data.filter(l => l._id !== id && l.id !== id);
        saveLocalLocations(next);
        return response.data;
      }
      return response.data;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Failed to delete location';

      // Local fallback
      if (!error.response || error.response.status >= 500) {
        const local = getLocalLocations();
        const next = local.data.filter(l => l._id !== id && l.id !== id);
        saveLocalLocations(next);
        return { success: true, message: 'Location deleted locally', source: 'localStorage' };
      }

      console.error('Delete location error:', error);
      return { success: false, message };
    }
  },

  // Bulk add locations (array of names)
  bulkAddLocations: async (locationsArray) => {
    try {
      const response = await api.post('/admin/locations/bulk', {
        locations: locationsArray
      });
      if (response.data && response.data.success) {
        // Reload full list to sync cache
        await settingsApi.getAllLocations();
        return response.data;
      }
      return response.data;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Failed to bulk add locations';
      console.error('Bulk add locations error:', error);
      return { success: false, message };
    }
  },

  // ============ UTILITIES ============

  // Clear cached locations (call on logout)
  clearLocalCache: () => {
    try {
      localStorage.removeItem(LOCATIONS_STORAGE_KEY);
    } catch (error) {
      console.error('Error clearing locations cache:', error);
    }
  },
};

export default settingsApi;