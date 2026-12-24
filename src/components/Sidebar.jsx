import { motion } from 'framer-motion';
import { Settings } from 'lucide-react';
import { FaHome, FaUsers, FaSchool, FaChalkboardTeacher, FaCog, FaSignOutAlt, FaGraduationCap } from 'react-icons/fa';
import { FiCreditCard, FiMessageSquare } from 'react-icons/fi';
import "tailwindcss";

const NavItem = ({ icon, text, active, onClick, sidebarOpen }) => {
  return (
    <motion.div
      className={`flex items-center px-4 py-3 cursor-pointer ${active ? 'bg-orange-700' : 'hover:bg-orange-700'}`}
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
    >
      <div className="text-lg mr-3">{icon}</div>
      {sidebarOpen && <span>{text}</span>}
    </motion.div>
  );
};

const Sidebar = ({ sidebarOpen, setSidebarOpen, activeTab, setActiveTab }) => {
  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/login';
  };

  return (
    <motion.div 
      className={`fixed top-0 left-0 h-screen bg-orange-600 text-white ${sidebarOpen ? 'w-64' : 'w-20'} transition-all duration-300 flex flex-col z-50`}
      initial={{ width: 256 }}
      animate={{ width: sidebarOpen ? 256 : 80 }}
    >
      <div className="p-4 flex items-center justify-between border-b border-orange-500">
        {sidebarOpen ? (
          <h1 className="text-2xl font-bold">Raynott Admin</h1>
        ) : (
          <h1 className="text-2xl font-bold">R</h1>
        )}
        <button 
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1 rounded-full hover:bg-orange-700"
        >
          {sidebarOpen ? '«' : '»'}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <NavItem 
          icon={<FaCog />} 
          text="Registered" 
          active={activeTab === 'Registered'} 
          onClick={() => setActiveTab('Registered')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<Settings />} 
          text="Settings" 
          active={activeTab === 'Settings'} 
          onClick={() => setActiveTab('Settings')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FiCreditCard />} 
          text="Create Plans" 
          active={activeTab === 'Plans'} 
          onClick={() => setActiveTab('Plans')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FiMessageSquare />} 
          text="Plans and Limits" 
          active={activeTab === 'Enquiries'} 
          onClick={() => setActiveTab('Enquiries')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FaSchool />} 
          text="Schools" 
          active={activeTab === 'schools'} 
          onClick={() => setActiveTab('schools')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FaGraduationCap />} 
          text="Colleges" 
          active={activeTab === 'colleges'} 
          onClick={() => setActiveTab('colleges')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FaGraduationCap />} 
          text="PU Colleges" 
          active={activeTab === 'pucolleges'} 
          onClick={() => setActiveTab('pucolleges')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FaChalkboardTeacher />} 
          text="Coaching/Tuition Centers" 
          active={activeTab === 'coaching/tuitions'} 
          onClick={() => setActiveTab('coaching/tuitions')}
          sidebarOpen={sidebarOpen}
        />
        <NavItem 
          icon={<FaUsers />} 
          text="All Teachers" 
          active={activeTab === 'teachers'} 
          onClick={() => setActiveTab('teachers')}
          sidebarOpen={sidebarOpen}
        />
        
        <NavItem 
          icon={<FaCog />} 
          text="Bookings" 
          active={activeTab === 'Bookings'} 
          onClick={() => setActiveTab('Bookings')}
          sidebarOpen={sidebarOpen}
        />
      </nav>

      <div className="p-4 border-t border-orange-500">
        <NavItem 
          icon={<FaSignOutAlt />} 
          text="Logout" 
          active={false}
          onClick={handleLogout}
          sidebarOpen={sidebarOpen}
        />
      </div>
    </motion.div>
  );
};

export default Sidebar;