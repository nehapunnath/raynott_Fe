import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaPlus, FaEdit, FaTrash, FaEye, FaEyeSlash, FaMapMarkerAlt, FaSave, FaTimes } from 'react-icons/fa';
import settingsApi from '../../services/SettingsApi';

const AdminSettings = () => {
  const [locations, setLocations] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchLocations();
  }, []);

  // Auto-clear message after 3s
  useEffect(() => {
    if (!message.text) return;
    const t = setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    return () => clearTimeout(t);
  }, [message]);

  const fetchLocations = async () => {
    try {
      setLoading(true);
      const res = await settingsApi.getAllLocations();
      setLocations(res.data || []);
    } catch (err) {
      console.error('Fetch locations error:', err);
      setLocations([]);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!name.trim()) {
      setMessage({ type: 'error', text: 'Location name is required' });
      return;
    }

    setSubmitting(true);
    try {
      const res = editingId
        ? await settingsApi.updateLocation(editingId, name.trim())
        : await settingsApi.addLocation(name.trim());

      if (res.success) {
        if (editingId) {
          setLocations((prev) =>
            prev.map((l) => (l._id === editingId ? { ...l, ...res.data } : l))
          );
          setMessage({ type: 'success', text: 'Location updated' });
        } else {
          setLocations((prev) => [...prev, res.data]);
          setMessage({ type: 'success', text: 'Location added' });
        }
        resetForm();
      } else {
        setMessage({ type: 'error', text: res.message || 'Something went wrong' });
      }
    } catch (err) {
      console.error('Submit error:', err);
      setMessage({ type: 'error', text: 'Failed to save location' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (loc) => {
    setName(loc.name);
    setEditingId(loc._id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this location?')) return;

    // Optimistic remove
    const previous = locations;
    setLocations((prev) => prev.filter((l) => l._id !== id));

    try {
      const res = await settingsApi.deleteLocation(id);
      if (res.success) {
        setMessage({ type: 'success', text: 'Location deleted' });
      } else {
        // Rollback
        setLocations(previous);
        setMessage({ type: 'error', text: res.message || 'Delete failed' });
      }
    } catch (err) {
      setLocations(previous);
      console.error('Delete error:', err);
      setMessage({ type: 'error', text: 'Delete failed' });
    }
  };

  const handleToggleVisibility = async (loc) => {
    const previous = locations;
    const newVisibility = !(loc.isVisible !== false);

    // Optimistic update
    setLocations((prev) =>
      prev.map((l) =>
        l._id === loc._id ? { ...l, isVisible: newVisibility } : l
      )
    );

    try {
      const res = await settingsApi.toggleLocationVisibility(loc._id);
      if (res.success) {
        setLocations((prev) =>
          prev.map((l) =>
            l._id === loc._id
              ? { ...l, isVisible: res.data.isVisible }
              : l
          )
        );
        setMessage({
          type: 'success',
          text: res.message || (newVisibility ? 'Location is now visible' : 'Location hidden'),
        });
      } else {
        // Rollback
        setLocations(previous);
        setMessage({ type: 'error', text: res.message || 'Toggle failed' });
      }
    } catch (err) {
      setLocations(previous);
      console.error('Toggle visibility error:', err);
      setMessage({ type: 'error', text: 'Toggle failed' });
    }
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Settings</h1>
          <p className="text-gray-500 mt-1">Manage locations</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(!showForm);
          }}
          className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 flex items-center gap-2 transition"
        >
          <FaPlus /> {showForm ? 'Close' : 'Add Location'}
        </button>
      </div>

      {message.text && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mb-4 p-3 rounded-lg text-sm ${
            message.type === 'error'
              ? 'bg-red-100 text-red-700 border border-red-300'
              : 'bg-green-100 text-green-700 border border-green-300'
          }`}
        >
          {message.text}
        </motion.div>
      )}

      {/* Add / Edit Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-lg shadow-md p-6 border border-orange-200"
            >
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <FaMapMarkerAlt className="text-orange-600" />
                {editingId ? 'Edit Location' : 'Add New Location'}
              </h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bangalore, Chennai, Kochi"
                  autoFocus
                  disabled={submitting}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none disabled:bg-gray-100"
                />
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-orange-600 text-white px-5 py-2 rounded-lg hover:bg-orange-700 flex items-center gap-2 transition disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <FaSave /> {submitting ? 'Saving...' : editingId ? 'Update' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={submitting}
                  className="bg-gray-200 text-gray-700 px-5 py-2 rounded-lg hover:bg-gray-300 flex items-center gap-2 transition disabled:opacity-60"
                >
                  <FaTimes /> Cancel
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Locations list */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden border border-orange-200">
        <div className="px-6 py-4 bg-orange-50 border-b border-orange-200">
          <h2 className="text-lg font-semibold text-gray-800">
            Locations ({locations.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-10 text-center text-gray-500">Loading...</div>
        ) : locations.length === 0 ? (
          <div className="p-10 text-center text-gray-500">
            <FaMapMarkerAlt className="text-4xl mx-auto mb-3 text-gray-300" />
            <p>No locations added yet.</p>
            <button
              onClick={() => setShowForm(true)}
              className="mt-4 text-orange-600 hover:text-orange-700 font-medium"
            >
              + Add your first location
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {locations.map((loc) => (
              <motion.li
                key={loc._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`flex items-center justify-between px-6 py-4 hover:bg-orange-50 ${
                  loc.isVisible === false ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <FaMapMarkerAlt className="text-orange-600" />
                  <span
                    className={`font-medium text-gray-800 ${
                      loc.isVisible === false ? 'line-through' : ''
                    }`}
                  >
                    {loc.name}
                  </span>
                  {/* <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      loc.isVisible !== false
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {loc.isVisible !== false ? 'Visible' : 'Hidden'}
                  </span> */}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleEdit(loc)}
                    title="Edit"
                    className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition"
                  >
                    <FaEdit />
                  </button>

                  {/* <button
                    onClick={() => handleToggleVisibility(loc)}
                    title={loc.isVisible !== false ? 'Hide' : 'Show'}
                    className={`p-2 rounded-lg transition ${
                      loc.isVisible !== false
                        ? 'bg-green-50 text-green-600 hover:bg-green-100'
                        : 'bg-yellow-50 text-yellow-600 hover:bg-yellow-100'
                         
                    }`}
                  >
                    {loc.isVisible !== false ? <FaEye /> : <FaEyeSlash />}
                  </button> */}

                  <button
                    onClick={() => handleDelete(loc._id)}
                    title="Delete"
                    className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition"
                  >
                    <FaTrash />
                  </button>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AdminSettings;