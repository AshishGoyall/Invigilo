import React, { useState, useEffect } from 'react';
import apiClient from '../../api/apiClient';
import Navbar from '../../components/Navbar';
import UsersTab from './UsersTab';
import ExamsTab from './ExamsTab';
import QuestionBankTab from './QuestionBankTab';
import AttemptsTab from './AttemptsTab';
import StatsTab from './StatsTab';
import ProctorTab from './ProctorTab';
import { Users, FileText, HelpCircle, CheckSquare, BarChart3, ShieldAlert } from 'lucide-react';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('exams');
  const [metrics, setMetrics] = useState({ totalUsers: 0, totalExams: 0, totalAttempts: 0 });
  const [bankPreselectedExamId, setBankPreselectedExamId] = useState(null);

  useEffect(() => {
    loadMetrics();
  }, [activeTab]);

  const loadMetrics = async () => {
    try {
      const res = await apiClient.get('/admin/metrics');
      setMetrics(res.data);
    } catch (err) {
      console.error('Error loading metrics:', err);
    }
  };

  const handleSelectExamForBank = (examId) => {
    setBankPreselectedExamId(examId);
    setActiveTab('questions');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col text-slate-100">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Total Users</span>
              <div className="text-2xl font-bold text-white mt-1 font-mono">{metrics.totalUsers}</div>
            </div>
            <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Exams Configured</span>
              <div className="text-2xl font-bold text-white mt-1 font-mono">{metrics.totalExams}</div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Total Attempts</span>
              <div className="text-2xl font-bold text-white mt-1 font-mono">{metrics.totalAttempts}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckSquare className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 sm:space-x-2 border-b border-slate-800 mb-8 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('exams')}
            className={`flex items-center space-x-2 pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === 'exams'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Exams</span>
          </button>

          <button
            onClick={() => setActiveTab('questions')}
            className={`flex items-center space-x-2 pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === 'questions'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>Question Bank</span>
          </button>

          <button
            onClick={() => setActiveTab('attempts')}
            className={`flex items-center space-x-2 pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === 'attempts'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Attempts & Grading</span>
          </button>

          <button
            onClick={() => setActiveTab('proctor')}
            className={`flex items-center space-x-2 pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === 'proctor'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Proctoring & Evidence</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`flex items-center space-x-2 pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === 'stats'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Exam Statistics</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center space-x-2 pb-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
              activeTab === 'users'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>User Management</span>
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'exams' && <ExamsTab onSelectExamForBank={handleSelectExamForBank} />}
        {activeTab === 'questions' && <QuestionBankTab preselectedExamId={bankPreselectedExamId} />}
        {activeTab === 'attempts' && <AttemptsTab />}
        {activeTab === 'proctor' && <ProctorTab />}
        {activeTab === 'stats' && <StatsTab />}
        {activeTab === 'users' && <UsersTab />}
      </main>
    </div>
  );
}
