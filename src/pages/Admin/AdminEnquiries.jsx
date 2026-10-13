// Plans And Limit
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiSearch, FiMail, FiPhone, FiRefreshCw, FiInbox,
  FiLoader, FiX, FiUser, FiClock,
  FiCheckCircle, FiXCircle, FiInfo, FiMessageSquare,
  FiBriefcase, FiCalendar, FiChevronDown, FiChevronUp,
  FiUnlock, FiLock, FiPlus, FiMinus, FiTrash2,
  FiSave, FiRotateCcw, FiPackage, FiGift
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import enquiryApi from '../../services/EnquiryApi';
import schoolApi from '../../services/schoolApi';
import collegeApi from '../../services/collegeApi';
import puCollegeApi from '../../services/pucollegeApi';
import TuitionCoachingApi from '../../services/TuitionCoachingApi';
import teacherApi from '../../services/TeacherApi';

// ✅ Special sentinel value for "Free" plan
const FREE_PLAN_ID = '__free__';
const FREE_PLAN_NAME = 'Free';

const AdminEnquiries = () => {
  const [enquiries, setEnquiries] = useState([]);
  const [institutions, setInstitutions] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all'); // all | with-plan | without-plan
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [expandedInstitutions, setExpandedInstitutions] = useState({});

  // Limit management state
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [limitData, setLimitData] = useState({
    institutionId: null,
    institutionName: '',
    customLimit: 0,
    selectedPlanId: FREE_PLAN_ID,
  });
  const [savingLimit, setSavingLimit] = useState(false);
  const [resettingLimit, setResettingLimit] = useState(null);

  // Plans state
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);

  const DEFAULT_FREE_LIMIT = 5;

  // ============ Extract data from any API response ============
  const extractDataFromResponse = (response) => {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (response.success && response.data) {
      if (Array.isArray(response.data)) return response.data;
      if (typeof response.data === 'object') {
        return Object.keys(response.data).map((k) => ({
          id: k,
          ...response.data[k],
        }));
      }
    }
    if (response.data) {
      if (Array.isArray(response.data)) return response.data;
      if (typeof response.data === 'object') {
        return Object.keys(response.data).map((k) => ({
          id: k,
          ...response.data[k],
        }));
      }
    }
    return [];
  };

  // ============ Fetch all institutions from every API ============
  const fetchAllInstitutionsFromAPIs = async () => {
    const results = [];

    const fetchOne = async (label, fn, type, imageField) => {
      try {
        const res = await fn();
        const data = extractDataFromResponse(res);
        data.forEach((item) => {
          results.push({
            id: item.id || item._id,
            name:
              item.name ||
              item.schoolName ||
              item.collegeName ||
              item.centerName ||
              item.teacherName ||
              `${type} (unnamed)`,
            type,
            email: item.email || item.contactEmail || '',
            phone: item.phone || item.contactNumber || '',
            image:
              item[imageField] ||
              item.image ||
              item.profileImage ||
              '',
            city: item.city || item.location || '',
          });
        });
        console.log(`✅ Loaded ${data.length} ${label}`);
      } catch (err) {
        console.warn(`⚠️ Could not fetch ${label}:`, err.message);
      }
    };

    await Promise.all([
      fetchOne('Schools', () => schoolApi.getSchools(), 'School', 'schoolImage'),
      fetchOne('Colleges', () => collegeApi.getColleges(), 'College', 'collegeImage'),
      fetchOne('PU Colleges', () => puCollegeApi.getPUColleges(), 'PU College', 'collegeImage'),
      fetchOne('Coaching Centers', () => TuitionCoachingApi.getTuitionCoachings(), 'Coaching/Tuition', 'centerImage'),
      fetchOne('Teachers', () => teacherApi.getTeachers(), 'All Teachers', 'profileImage'),
    ]);

    console.log(`📋 Total institutions loaded from APIs: ${results.length}`);
    return results;
  };

  // ============ Main fetch ============
  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch plans
      setPlansLoading(true);
      try {
        const plansResult = await enquiryApi.getAllPlans();
        if (plansResult && plansResult.success && Array.isArray(plansResult.data)) {
          setPlans(plansResult.data);
          console.log(`📋 Loaded ${plansResult.data.length} plans`);
        }
      } catch (planErr) {
        console.warn('⚠️ Could not fetch plans:', planErr);
      } finally {
        setPlansLoading(false);
      }

      // 2. Fetch all enquiries
      console.log('📡 Fetching all enquiries...');
      const result = await enquiryApi.getAllEnquiries({ limit: 500 });
      let enquiriesData = [];
      if (result && result.success && result.data) {
        enquiriesData = Array.isArray(result.data) ? result.data : [];
      } else if (result && Array.isArray(result)) {
        enquiriesData = result;
      } else if (result && result.enquiries) {
        enquiriesData = result.enquiries;
      }
      if (!Array.isArray(enquiriesData)) enquiriesData = [];
      console.log(`📋 Loaded ${enquiriesData.length} enquiries`);
      setEnquiries(enquiriesData);

      // 3. Fetch saved limits
      let savedLimits = {};
      try {
        const limitsResult = await enquiryApi.getAllInstitutionLimits();
        console.log('📊 Limits result:', limitsResult);
        if (limitsResult && limitsResult.success && Array.isArray(limitsResult.data)) {
          limitsResult.data.forEach((limit) => {
            // ✅ Normalize Free plan detection
            const isFree =
              limit.planId === FREE_PLAN_ID ||
              (limit.planName || '').toLowerCase() === 'free' ||
              (!limit.planId && !limit.planName && (limit.customLimit || 0) === 0);

            savedLimits[limit.institutionId] = {
              customLimit: isFree ? 0 : (limit.customLimit || 0),
              totalLimit: limit.totalLimit || DEFAULT_FREE_LIMIT,
              updatedAt: limit.updatedAt || limit.lastUpdatedAt,
              planName: isFree ? FREE_PLAN_NAME : (limit.planName || null),
              planId: isFree ? FREE_PLAN_ID : (limit.planId || null),
            };
            console.log(
              ` Institution ${limit.institutionId} → plan: ${savedLimits[limit.institutionId].planName} (${savedLimits[limit.institutionId].planId})`
            );
          });
        }
      } catch (e) {
        console.warn('⚠️ Could not fetch limits from API, using localStorage');
        savedLimits = JSON.parse(localStorage.getItem('institutionLimits') || '{}');
      }

      // 4. Fetch all institutions
      const allInsts = await fetchAllInstitutionsFromAPIs();

      // 5. Group enquiries by institutionId
      const enquiryGroups = {};
      enquiriesData.forEach((enquiry) => {
        const instId = enquiry.institutionId || 'unknown';
        if (!enquiryGroups[instId]) {
          enquiryGroups[instId] = [];
        }
        enquiryGroups[instId].push(enquiry);
      });

      // 6. Build the final map — every institution from allInsts gets an entry
      const grouped = {};

      const buildInstitutionEntry = (inst, instEnquiries, savedLimit) => {
        const customLimit = savedLimit?.customLimit || 0;
        const planName = savedLimit?.planName || FREE_PLAN_NAME;
        const planId = savedLimit?.planId || FREE_PLAN_ID;

        return {
          id: inst.id,
          name: inst.name,
          type: inst.type,
          email: inst.email,
          phone: inst.phone,
          image: inst.image,
          city: inst.city,
          enquiries: instEnquiries,
          stats: {
            total: instEnquiries.length,
            pending: instEnquiries.filter((e) => e.status === 'pending').length,
            responded: instEnquiries.filter((e) => e.status === 'responded').length,
            closed: instEnquiries.filter((e) => e.status === 'closed').length,
          },
          freeLimit: DEFAULT_FREE_LIMIT,
          customLimit,
          totalLimit: DEFAULT_FREE_LIMIT + customLimit,
          lastUpdated: savedLimit?.updatedAt || null,
          assignedPlan: planName,
          assignedPlanId: planId,
        };
      };

      //    a) Add every institution from the API fetch
      allInsts.forEach((inst) => {
        const savedLimit = savedLimits[inst.id];
        const instEnquiries = enquiryGroups[inst.id] || [];
        grouped[inst.id] = buildInstitutionEntry(inst, instEnquiries, savedLimit);
      });

      //    b) Add any institution that has enquiries but wasn't in allInsts
      Object.keys(enquiryGroups).forEach((instId) => {
        if (!grouped[instId]) {
          const firstEnq = enquiryGroups[instId][0];
          const savedLimit = savedLimits[instId];
          const pseudoInst = {
            id: instId,
            name: firstEnq.institutionName || 'Unknown Institution',
            type: firstEnq.institutionType || 'Unknown',
            email: firstEnq.institutionEmail,
            phone: firstEnq.institutionPhone,
            image: '',
            city: '',
          };
          grouped[instId] = buildInstitutionEntry(
            pseudoInst,
            enquiryGroups[instId],
            savedLimit
          );
        }
      });

      setInstitutions(grouped);
      console.log(`📋 Grouped into ${Object.keys(grouped).length} institutions`);
    } catch (error) {
      console.error('❌ Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  // ============ Update limit ============
  const handleUpdateLimit = async () => {
    const { institutionId, customLimit, selectedPlanId } = limitData;
    if (!institutionId) return toast.error('Institution not found');
    if (customLimit < 0) return toast.warning('Limit cannot be negative');

    const isFreePlan = selectedPlanId === FREE_PLAN_ID;

    setSavingLimit(true);
    try {
      const institution = institutions[institutionId];
      const selectedPlan = isFreePlan
        ? null
        : plans.find((p) => p.id === selectedPlanId);

      const result = await enquiryApi.setInstitutionLimit(institutionId, {
        customLimit: isFreePlan ? 0 : Number(customLimit),
        institutionName: institution?.name || '',
        institutionType: institution?.type || '',
        institutionEmail: institution?.email || '',
        planId: isFreePlan ? FREE_PLAN_ID : (selectedPlanId || null),
        planName: isFreePlan ? FREE_PLAN_NAME : (selectedPlan?.name || null),
        planPrice: isFreePlan ? 0 : (selectedPlan?.price || null),
        note: isFreePlan
          ? 'Reset to Free plan by admin'
          : selectedPlan
            ? `Assigned plan: ${selectedPlan.name}`
            : 'Updated by admin from dashboard',
      });

      if (result && result.success) {
        toast.success(
          isFreePlan
            ? `"${FREE_PLAN_NAME}" plan applied to ${limitData.institutionName}!`
            : `Plan & limit updated for ${limitData.institutionName}!`
        );

        //  Update local state immediately
        setInstitutions((prev) => ({
          ...prev,
          [institutionId]: {
            ...prev[institutionId],
            customLimit: isFreePlan ? 0 : Number(customLimit),
            totalLimit: isFreePlan
              ? DEFAULT_FREE_LIMIT
              : DEFAULT_FREE_LIMIT + Number(customLimit),
            lastUpdated: new Date().toISOString(),
            assignedPlan: isFreePlan
              ? FREE_PLAN_NAME
              : (selectedPlan?.name || 'Custom Limit'),
            assignedPlanId: isFreePlan
              ? FREE_PLAN_ID
              : (selectedPlanId || null),
          },
        }));

        setShowLimitModal(false);
        setLimitData({
          institutionId: null,
          institutionName: '',
          customLimit: 0,
          selectedPlanId: FREE_PLAN_ID,
        });
      } else {
        toast.error(result?.message || 'Failed to update limit');
      }
    } catch (error) {
      console.error('Error updating limit:', error);
      toast.error('Failed to update limit');
    } finally {
      setSavingLimit(false);
    }
  };

  // ============ Reset limit ============
  const handleResetLimit = async (institutionId) => {
    if (!window.confirm('Reset this institution limit to default (5 free)?')) return;

    setResettingLimit(institutionId);
    try {
      const result = await enquiryApi.setInstitutionLimit(institutionId, {
        customLimit: 0,
        planId: FREE_PLAN_ID,
        planName: FREE_PLAN_NAME,
        planPrice: 0,
        note: 'Reset to Free plan by admin',
      });

      if (result && result.success) {
        toast.success('Reset to Free plan');
        setInstitutions((prev) => ({
          ...prev,
          [institutionId]: {
            ...prev[institutionId],
            customLimit: 0,
            totalLimit: DEFAULT_FREE_LIMIT,
            lastUpdated: new Date().toISOString(),
            assignedPlan: FREE_PLAN_NAME,
            assignedPlanId: FREE_PLAN_ID,
          },
        }));
      } else {
        toast.error(result?.message || 'Failed to reset limit');
      }
    } catch (error) {
      console.error('Error resetting limit:', error);
      toast.error('Failed to reset limit');
    } finally {
      setResettingLimit(null);
    }
  };

  // ============ Initial load ============
  useEffect(() => {
    fetchAllData();
  }, []);

  // ============ Computed list ============
  const institutionList = useMemo(() => {
    let list = Object.values(institutions);

    if (filterType !== 'all') {
      list = list.filter((inst) =>
        inst.type?.toLowerCase().includes(filterType.toLowerCase())
      );
    }

    if (filterStatus === 'with-plan') {
      // Exclude Free plan
      list = list.filter(
        (inst) =>
          inst.assignedPlanId !== FREE_PLAN_ID && inst.customLimit > 0
      );
    } else if (filterStatus === 'without-plan') {
      // Free plan only
      list = list.filter(
        (inst) =>
          inst.assignedPlanId === FREE_PLAN_ID || inst.customLimit === 0
      );
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      list = list.filter(
        (inst) =>
          inst.name?.toLowerCase().includes(term) ||
          inst.email?.toLowerCase().includes(term)
      );
    }

    // Sort: with paid plan first, then Free, then alphabetical
    list.sort((a, b) => {
      const aHasPlan = a.assignedPlanId !== FREE_PLAN_ID && a.customLimit > 0;
      const bHasPlan = b.assignedPlanId !== FREE_PLAN_ID && b.customLimit > 0;
      if (aHasPlan && !bHasPlan) return -1;
      if (!aHasPlan && bHasPlan) return 1;

      return a.name.localeCompare(b.name);
    });

    return list;
  }, [institutions, filterType, filterStatus, searchTerm]);

  const stats = useMemo(() => {
    const all = Object.values(institutions);
    const paidPlanInstitutions = all.filter(
      (i) => i.assignedPlanId !== FREE_PLAN_ID && i.customLimit > 0
    );
    return {
      totalInstitutions: all.length,
      withPlan: paidPlanInstitutions.length,
      freeInstitutions: all.length - paidPlanInstitutions.length,
    };
  }, [institutions]);

  // ============ Handlers ============
  const toggleInstitutionExpand = (instId) => {
    setExpandedInstitutions((prev) => ({
      ...prev,
      [instId]: !prev[instId],
    }));
  };

  const handleUpdateStatus = async (enquiryId, newStatus) => {
    try {
      const result = await enquiryApi.updateEnquiryStatus(enquiryId, newStatus);
      if (result && result.success) {
        toast.success(`Status updated to ${newStatus}`);
        await fetchAllData();
      } else {
        toast.error('Failed to update status');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Failed to update status');
    }
  };

  const handleDeleteEnquiry = async (enquiryId) => {
    if (!window.confirm('Delete this enquiry?')) return;
    try {
      const result = await enquiryApi.deleteEnquiry(enquiryId);
      if (result && result.success) {
        toast.success('Enquiry deleted');
        await fetchAllData();
      } else {
        toast.error('Failed to delete enquiry');
      }
    } catch (error) {
      console.error('Error deleting enquiry:', error);
      toast.error('Failed to delete enquiry');
    }
  };

  // ✅ Open modal — pre-selects the current plan (Free or paid)
  const openLimitModal = (institution) => {
    console.log('🎯 Opening modal for:', institution.name);
    console.log('   assignedPlanId:', institution.assignedPlanId);
    console.log('   assignedPlan:', institution.assignedPlan);

    let planId = institution.assignedPlanId || FREE_PLAN_ID;
    // If it's a "Custom Limit" or a paid plan, try to match by name
    if (
      planId &&
      planId !== FREE_PLAN_ID &&
      !plans.find((p) => p.id === planId) &&
      institution.assignedPlan
    ) {
      const match = plans.find(
        (p) => p.name?.toLowerCase() === institution.assignedPlan?.toLowerCase()
      );
      if (match) {
        planId = match.id;
        console.log('   Recovered planId from name:', planId);
      }
    }

    setLimitData({
      institutionId: institution.id,
      institutionName: institution.name,
      customLimit: institution.customLimit || 0,
      selectedPlanId: planId,
    });
    setShowLimitModal(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'responded': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'closed': return 'bg-green-100 text-green-700 border-green-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return FiClock;
      case 'responded': return FiCheckCircle;
      case 'closed': return FiXCircle;
      default: return FiClock;
    }
  };

  const getTypeColor = (type) => {
    const t = (type || '').toLowerCase();
    if (t.includes('school')) return 'bg-blue-100 text-blue-700';
    if (t.includes('college') && !t.includes('pu')) return 'bg-purple-100 text-purple-700';
    if (t.includes('pu')) return 'bg-indigo-100 text-indigo-700';
    if (t.includes('coaching') || t.includes('tuition')) return 'bg-pink-100 text-pink-700';
    if (t.includes('teacher')) return 'bg-green-100 text-green-700';
    return 'bg-gray-100 text-gray-700';
  };

  // ============ Render limit modal ============
  const renderLimitModal = () => {
    if (!showLimitModal) return null;
    const institution = institutions[limitData.institutionId];
    if (!institution) return null;

    const currentLimit = institution.totalLimit;
    const customLimit = limitData.customLimit;
    const newTotalLimit =
      limitData.selectedPlanId === FREE_PLAN_ID
        ? DEFAULT_FREE_LIMIT
        : DEFAULT_FREE_LIMIT + customLimit;
    const hasExistingCustomLimit = institution.customLimit > 0;
    const selectedPlan = plans.find((p) => p.id === limitData.selectedPlanId);
    const isFreePlan = limitData.selectedPlanId === FREE_PLAN_ID;

    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto">
          <div className="p-6 border-b border-gray-200 sticky top-0 bg-white z-10 rounded-t-2xl">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  <FiUnlock className="text-orange-500" />
                  Assign Plan & Limit
                </h3>
                <p className="text-sm font-bold text-orange-500 mt-1">
                  {institution.name}
                </p>
              </div>
              <button
                onClick={() => setShowLimitModal(false)}
                disabled={savingLimit}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              >
                <FiX className="w-5 h-5 text-gray-500" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {institution.assignedPlan && (
              <div
                className={`border rounded-lg p-3 ${
                  institution.assignedPlanId === FREE_PLAN_ID
                    ? 'bg-gray-50 border-gray-200'
                    : 'bg-green-50 border-green-200'
                }`}
              >
                <p
                  className={`text-xs flex items-center gap-2 ${
                    institution.assignedPlanId === FREE_PLAN_ID
                      ? 'text-gray-700'
                      : 'text-green-700'
                  }`}
                >
                  {institution.assignedPlanId === FREE_PLAN_ID ? (
                    <FiGift className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <FiCheckCircle className="w-4 h-4 flex-shrink-0" />
                  )}
                  <span>
                    Currently assigned:{' '}
                    <strong
                      className={
                        institution.assignedPlanId === FREE_PLAN_ID
                          ? 'text-gray-800'
                          : 'text-green-800'
                      }
                    >
                      {institution.assignedPlan}
                    </strong>
                    {institution.customLimit > 0 && (
                      <> — {institution.customLimit} additional enquiries</>
                    )}
                  </span>
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-800">{currentLimit}</p>
                <p className="text-xs text-gray-500 mt-1">Current Limit</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-blue-600">
                  {isFreePlan ? 0 : customLimit}
                </p>
                <p className="text-xs text-blue-600 mt-1">Additional</p>
              </div>
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-green-600">{newTotalLimit}</p>
                <p className="text-xs text-green-600 mt-1">New Limit</p>
              </div>
            </div>

            <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
              <p className="text-sm text-blue-700 flex items-start gap-2">
                <FiInfo className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  Default free limit is <strong>{DEFAULT_FREE_LIMIT}</strong>{' '}
                  enquiries. Assign a plan or set a custom limit to unlock more.
                </span>
              </p>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2 flex items-center gap-2">
                <FiPackage className="w-4 h-4 text-orange-500" />
                Select Plan
              </label>
              <select
                value={limitData.selectedPlanId}
                onChange={(e) => {
                  const planId = e.target.value;
                  if (planId === FREE_PLAN_ID) {
                    setLimitData((prev) => ({
                      ...prev,
                      selectedPlanId: FREE_PLAN_ID,
                      customLimit: 0,
                    }));
                  } else {
                    const plan = plans.find((p) => p.id === planId);
                    setLimitData((prev) => ({
                      ...prev,
                      selectedPlanId: planId,
                      customLimit: plan ? Number(plan.enquiries) : prev.customLimit,
                    }));
                  }
                }}
                disabled={savingLimit || plansLoading}
                className="w-full px-4 py-2.5 bg-gray-50 text-gray-800 rounded-lg border border-gray-200 focus:outline-none focus:border-orange-500 focus:bg-white transition-all disabled:opacity-50"
              >
                {/* ✅ Free plan is always available */}
                <option value={FREE_PLAN_ID}>
                  🎁 Free — {DEFAULT_FREE_LIMIT} enquiries — ₹0
                </option>

                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {plan.enquiries} enquiries — ₹
                    {plan.price?.toLocaleString()}
                    {plan.isActive ? '' : ' (Inactive)'}
                  </option>
                ))}
              </select>

              {isFreePlan && (
                <div className="mt-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                    <span className="text-gray-600 flex items-center gap-1.5">
                      <FiGift className="w-3.5 h-3.5 text-gray-500" />
                      <strong className="text-gray-800">Free Plan</strong> —{' '}
                      {DEFAULT_FREE_LIMIT} free enquiries
                    </span>
                    <span className="font-bold text-gray-600">₹0</span>
                  </div>
                </div>
              )}

              {selectedPlan && !isFreePlan && (
                <div className="mt-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                    <span className="text-gray-600">
                      <strong className="text-gray-800">
                        {selectedPlan.name}
                      </strong>{' '}
                      — {selectedPlan.enquiries} enquiries
                    </span>
                    <span className="font-bold text-orange-600">
                      ₹{selectedPlan.price?.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Hide custom limit controls when Free is selected */}
            {!isFreePlan && (
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-2">
                  Additional Enquiries to Unlock
                </label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() =>
                      setLimitData((prev) => ({
                        ...prev,
                        customLimit: Math.max(0, prev.customLimit - 5),
                      }))
                    }
                    disabled={savingLimit}
                    className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                  >
                    <FiMinus className="w-4 h-4 text-gray-600" />
                  </button>
                  <input
                    type="number"
                    value={customLimit}
                    onChange={(e) =>
                      setLimitData((prev) => ({
                        ...prev,
                        customLimit: Math.max(0, parseInt(e.target.value) || 0),
                      }))
                    }
                    disabled={savingLimit}
                    className="flex-1 px-4 py-2.5 bg-gray-50 text-gray-800 rounded-lg border border-gray-200 focus:outline-none focus:border-orange-500 focus:bg-white text-center font-semibold text-lg disabled:opacity-50"
                    min="0"
                  />
                  <button
                    onClick={() =>
                      setLimitData((prev) => ({
                        ...prev,
                        customLimit: prev.customLimit + 5,
                      }))
                    }
                    disabled={savingLimit}
                    className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                  >
                    <FiPlus className="w-4 h-4 text-gray-600" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {[0, 5, 10, 20, 50, 100].map((num) => (
                    <button
                      key={num}
                      onClick={() =>
                        setLimitData((prev) => ({ ...prev, customLimit: num }))
                      }
                      disabled={savingLimit}
                      className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                        customLimit === num
                          ? 'bg-orange-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      } disabled:opacity-50`}
                    >
                      {num === 0 ? 'None' : `+${num}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Free enquiries:</span>
                  <span className="font-semibold text-gray-800">
                    {DEFAULT_FREE_LIMIT}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    Additional unlocked:
                  </span>
                  <span className="font-semibold text-green-600">
                    +{isFreePlan ? 0 : customLimit}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-orange-200">
                  <span className="text-sm font-semibold text-gray-700">
                    Total visible to institution:
                  </span>
                  <span className="font-bold text-orange-600 text-lg">
                    {newTotalLimit}
                  </span>
                </div>
              </div>
            </div>

            {hasExistingCustomLimit && (
              <div className="bg-red-50 rounded-xl p-4 border border-red-200">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-red-700">
                      Reset Limit
                    </p>
                    <p className="text-xs text-red-600 mt-0.5">
                      Set back to default {DEFAULT_FREE_LIMIT} free enquiries
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setShowLimitModal(false);
                      handleResetLimit(institution.id);
                    }}
                    disabled={resettingLimit === institution.id}
                    className="px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all text-sm flex items-center gap-1 disabled:opacity-50"
                  >
                    {resettingLimit === institution.id ? (
                      <FiLoader className="w-4 h-4 animate-spin" />
                    ) : (
                      <FiRotateCcw className="w-4 h-4" />
                    )}
                    Reset
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowLimitModal(false)}
                disabled={savingLimit}
                className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateLimit}
                disabled={savingLimit}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-lg hover:from-orange-600 hover:to-amber-600 transition-all font-medium flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingLimit ? (
                  <>
                    <FiLoader className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <FiSave className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============ Render detail modal ============
  const renderDetailModal = () => {
    if (!showDetailModal || !selectedEnquiry) return null;
    const enquiry = selectedEnquiry;
    const StatusIcon = getStatusIcon(enquiry.status);

    return (
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={() => setShowDetailModal(false)}
      >
        <div
          className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(
                      enquiry.status
                    )} flex items-center gap-1`}
                  >
                    <StatusIcon className="w-3 h-3" />
                    {enquiry.status.charAt(0).toUpperCase() +
                      enquiry.status.slice(1)}
                  </span>
                </div>
                <h3 className="text-2xl font-bold text-gray-800">
                  {enquiry.subject}
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  <FiCalendar className="inline w-3 h-3 mr-1" />
                  {new Date(enquiry.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <FiX className="w-5 h-5 text-gray-500" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
              <h4 className="text-sm font-semibold text-orange-700 mb-3 flex items-center gap-2">
                <FiBriefcase className="w-4 h-4" />
                Institution Information
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-gray-500">Name</p>
                  <p className="text-gray-800 font-medium">
                    {enquiry.institutionName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Type</p>
                  <p className="text-gray-800 font-medium">
                    {enquiry.institutionType}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
              <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <FiUser className="w-4 h-4" />
                Parent Information
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-gray-500">Name</p>
                  <p className="text-gray-800 font-medium">
                    {enquiry.parentName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Email</p>
                  <a
                    href={`mailto:${enquiry.parentEmail}`}
                    className="text-blue-600 hover:underline text-sm truncate"
                  >
                    {enquiry.parentEmail}
                  </a>
                </div>
                {enquiry.parentPhone && (
                  <div className="md:col-span-2">
                    <p className="text-xs text-gray-500">Phone</p>
                    <a
                      href={`tel:${enquiry.parentPhone}`}
                      className="text-green-600 hover:underline font-medium"
                    >
                      {enquiry.parentPhone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
              <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FiMessageSquare className="w-4 h-4" />
                Message
              </h4>
              <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                {enquiry.message}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
              <select
                value={enquiry.status}
                onChange={(e) => {
                  handleUpdateStatus(
                    enquiry.id || enquiry.enquiryId,
                    e.target.value
                  );
                  setShowDetailModal(false);
                }}
                className="px-4 py-2 bg-white text-gray-700 rounded-lg border border-gray-300 focus:outline-none focus:border-orange-500"
              >
                <option value="pending">Pending</option>
                <option value="responded">Responded</option>
                <option value="closed">Closed</option>
              </select>

              <button
                onClick={() => {
                  if (window.confirm('Delete this enquiry?')) {
                    handleDeleteEnquiry(enquiry.id || enquiry.enquiryId);
                    setShowDetailModal(false);
                  }
                }}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all flex items-center gap-2 ml-auto"
              >
                <FiTrash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============ Main render ============
  return (
    <div className="p-6 bg-orange-50 min-h-screen">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
            <FiBriefcase className="text-orange-500" />
            Institutions & Plans
          </h1>
          <p className="text-gray-500 mt-1">
            Assign plans, set limits for all institutions
          </p>
        </div>
        <button
          onClick={fetchAllData}
          disabled={isLoading}
          className="bg-orange-600 text-white px-5 py-2.5 rounded-lg hover:bg-orange-700 transition-all flex items-center gap-2 disabled:opacity-50"
        >
          <FiRefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl p-5 shadow">
          <p className="text-sm text-gray-500 font-medium">Total Institutions</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">
            {stats.totalInstitutions}
          </p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow">
          <p className="text-sm text-gray-500 font-medium">With Paid Plan</p>
          <p className="text-3xl font-bold text-green-600 mt-1">
            {stats.withPlan}
          </p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow">
          <p className="text-sm text-gray-500 font-medium">On Free Plan</p>
          <p className="text-3xl font-bold text-gray-500 mt-1">
            {stats.freeInstitutions}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 mb-6 shadow">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search institutions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 text-gray-800 rounded-lg border border-gray-200 focus:outline-none focus:border-orange-500 focus:bg-white transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <FiX className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full px-4 py-2.5 bg-gray-50 text-gray-800 rounded-lg border border-gray-200 focus:outline-none focus:border-orange-500 focus:bg-white transition-all"
          >
            <option value="all">All Institution Types</option>
            <option value="school">Schools</option>
            <option value="college">Colleges</option>
            <option value="pu">PU Colleges</option>
            <option value="coaching">Coaching/Tuition</option>
            <option value="teacher">Teachers</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full px-4 py-2.5 bg-gray-50 text-gray-800 rounded-lg border border-gray-200 focus:outline-none focus:border-orange-500 focus:bg-white transition-all"
          >
            <option value="all">All Plans</option>
            <option value="with-plan">With Paid Plan</option>
            <option value="without-plan">On Free Plan</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="bg-white rounded-xl p-12 text-center shadow">
          <FiLoader className="w-12 h-12 text-orange-500 animate-spin mx-auto mb-3" />
          <p className="text-gray-500">Loading institutions...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {institutionList.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center shadow">
              <FiInbox className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">
                No Institutions Found
              </h3>
              <p className="text-gray-500">
                {searchTerm || filterType !== 'all' || filterStatus !== 'all'
                  ? 'Try adjusting your filters'
                  : 'No institutions available'}
              </p>
            </div>
          ) : (
            institutionList.map((institution) => {
              const isFree = institution.assignedPlanId === FREE_PLAN_ID;
              const hasPaidPlan = !isFree && institution.customLimit > 0;
              const totalLimit = institution.totalLimit;

              return (
                <div
                  key={institution.id}
                  className={`bg-white rounded-xl shadow hover:shadow-md transition-all overflow-hidden border-l-4 ${
                    hasPaidPlan ? 'border-l-green-400' : 'border-l-gray-300'
                  }`}
                >
                  <div className="p-5">
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div
                          className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg ${
                            hasPaidPlan
                              ? 'bg-gradient-to-br from-green-500 to-emerald-500'
                              : 'bg-gradient-to-br from-gray-400 to-gray-500'
                          }`}
                        >
                          <span className="text-white font-bold text-xl">
                            {institution.name.charAt(0).toUpperCase()}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h3 className="text-lg font-bold text-gray-800 truncate">
                              {institution.name}
                            </h3>
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-medium ${getTypeColor(
                                institution.type
                              )}`}
                            >
                              {institution.type}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                            {institution.email && (
                              <span className="flex items-center gap-1">
                                <FiMail className="w-3.5 h-3.5 text-blue-500" />
                                {institution.email}
                              </span>
                            )}
                            {institution.phone && (
                              <span className="flex items-center gap-1">
                                <FiPhone className="w-3.5 h-3.5 text-green-500" />
                                {institution.phone}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full">
                              Limit: <strong>{totalLimit}</strong>
                            </span>
                            {institution.customLimit > 0 && (
                              <span className="text-xs px-2.5 py-1 bg-green-100 text-green-700 rounded-full">
                                +{institution.customLimit} extra
                              </span>
                            )}
                            {institution.lastUpdated && (
                              <span className="text-xs text-gray-400">
                                Updated:{' '}
                                {new Date(
                                  institution.lastUpdated
                                ).toLocaleDateString('en-IN')}
                              </span>
                            )}
                          </div>

                          {/* Plan badge */}
                          <div className="mt-2">
                            {isFree ? (
                              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full border border-gray-200 font-medium">
                                <FiGift className="w-3 h-3" />
                                {FREE_PLAN_NAME} Plan
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gradient-to-r from-orange-100 to-amber-100 text-orange-700 rounded-full border border-orange-200 font-medium">
                                <FiPackage className="w-3 h-3" />
                                {institution.assignedPlan}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => openLimitModal(institution)}
                          className={`px-4 py-2 rounded-lg transition-all text-sm flex items-center gap-2 shadow-md ${
                            isFree
                              ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white hover:from-green-600 hover:to-emerald-600 shadow-green-500/20'
                              : 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white hover:from-blue-600 hover:to-indigo-600 shadow-blue-500/20'
                          }`}
                        >
                          <FiUnlock className="w-4 h-4" />
                          {isFree ? 'Assign Plan / Limit' : 'Change Plan / Limit'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {renderLimitModal()}
      {renderDetailModal()}
    </div>
  );
};

export default AdminEnquiries;