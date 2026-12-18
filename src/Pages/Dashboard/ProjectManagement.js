import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import {
  Row,
  Col,
  Card,
  Form,
  Badge,
  Table,
  Dropdown,
  Nav,
  Tab,
  InputGroup,
} from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  FaPlus,
  FaEllipsisV, FaEdit, FaTrash, FaArrowLeft, FaTimes, FaExclamationTriangle,
  FaCheckCircle, FaUserPlus, FaInbox, FaPaperPlane,
  FaSyncAlt, FaComments, FaClock,
  FaPlay, FaPause, FaStop, FaVideo, FaUpload, FaFileImport, FaSearch
} from 'react-icons/fa';
import { FiArrowUpRight } from 'react-icons/fi';
import {
  LuActivity,
  LuArrowRight,
  LuCircle,
  LuFolder,
  LuLayers,
  LuPlus,
} from 'react-icons/lu';
import {
  logTime,
  getTimeLogsByTask,
  updateTimeLog
} from '../../services/timeTrackingService';
import {
  getAllProjectsApi,
  getMyProjectsApi,
  getEligiblePMsApi,
  getCompanyUsersApi,
  getProjectDetailsApi,
  createProjectApi,
  updateProjectApi,
  deleteProjectApi,
  addProjectMemberApi,
  removeProjectMemberApi,
  getProjectSprintsApi,
  createSprintApi,
  updateSprintApi,
  deleteSprintApi,
  getTasksByProjectApi,
  createTaskApi,
  updateTaskApi,
  updateTaskStatusApi,
  deleteTaskApi,
  getProjectDailyReportsApi,
  submitDailyReportApi,
  addDailyReportCommentApi,
  getMyTasksApi,
  updateSprintStatusApi,
  getTasksBySprintApi,
  getProjectCompletionStatusApi,
  completeProjectApi,
} from '../../Api/Project/project';
import { useSelector } from 'react-redux';
import { selectAuthUser, selectAuthPermissions, useHasPermission } from '../../redux/slices/authSlice';
import { buildAccessContext, isRuleAllowed } from '../../config/accessRules';
import StatusBadge from '../../Components/Common/StatusBadge';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import DataTable from '../../Components/Common/DataTable';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import { toast } from '../../Components/Common/StateToast';
import ConfirmModal from '../../Components/Common/ConfirmModal';
import {
  extractUniqueEmployeeRoles,
  formatEmployeeOptionLabel,
  getEmployeeRoleMeta,
  matchesEmployeeSearchAndRole,
} from '../../utils/employeeDisplay';
import './ProjectManagement.css';

// ============================================================
// Constants - Empty form templates & status/priority options
// ============================================================
const emptyProjectForm = {
  projectName: '',
  description: '',
  startDate: '',
  endDate: '',
  status: 'Pending',
  projectManager: '',
};

const emptySprintForm = {
  sprintName: '',
  startDate: '',
  endDate: '',
  status: 'Planned',
};

const emptyTaskForm = {
  taskName: '',
  description: '',
  priority: 'Medium',
  dueDate: '',
  assignedTo: '',
  sprintId: '',
};

const emptyMemberForm = {
  newMemberId: '',
};

const emptyDailyReportForm = {
  reportDate: new Date().toISOString().slice(0, 10),
  shift: 'FULL_DAY',
  title: '',
  description: '',
  preference: 1,
  referenceLink: '',
};

const PROJECT_STATUS_OPTIONS = ['Pending', 'In Progress', 'On Hold'];
const SPRINT_STATUS_OPTIONS = ['Planned', 'In Progress', 'Completed'];
const TASK_STATUS_OPTIONS = ['To Do', 'In Progress', 'Testing', 'Completed'];
const TASK_PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'];

function ProjectManagement() {
  const user = useSelector(selectAuthUser);
  const permissions = useSelector(selectAuthPermissions);
  const hasPermission = useHasPermission();

  // Role & Capability determination
  const userPriority = user?.priority ?? user?.role?.priority;
  const userPermissions = useMemo(
    () => permissions || user?.permissions || [],
    [permissions, user?.permissions]
  );
  const userRoleCode = user?.roleCode || user?.role?.roleCode;

  const isOwnerOrAdmin = userPriority === 1 || userPriority === 2 || userRoleCode === 'OWNER' || userRoleCode === 'ADMIN' || userPermissions.includes('*');
  const isDefaultPMRole = userRoleCode === 'PROJECT_MANAGER';
  const isProjectManager = isDefaultPMRole;
  const isEmployee = !isOwnerOrAdmin && !isDefaultPMRole;
  // Chairman has project.read only: full read access, zero project mutations.
  const isReadOnlyProjectViewer = String(userRoleCode || '').toUpperCase() === 'CHAIRMAN';

  // --- Core data ---
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');

  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDetails, setProjectDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [sprints, setSprints] = useState([]);
  const [sprintsLoading, setSprintsLoading] = useState(false);

  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  const [companyUsers, setCompanyUsers] = useState([]);
  const [companyUsersLoading, setCompanyUsersLoading] = useState(false);

  const [eligiblePMs, setEligiblePMs] = useState([]);

  // Daily Reports for selected project
  const [projectReports, setProjectReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all');
  const [dailyReportForm, setDailyReportForm] = useState(emptyDailyReportForm);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [commentTextMap, setCommentTextMap] = useState({});
  const [submittingCommentMap, setSubmittingCommentMap] = useState({});

  // Active Workspace Tab
  const [activeTab, setActiveTab] = useState('overview');
  const [projectSearch, setProjectSearch] = useState('');

  // Responsive / Mobile
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'detail'

  // Filters
  const [sprintFilter, setSprintFilter] = useState('all');
  const [taskStatusFilter, setTaskStatusFilter] = useState('all');
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState('all');

  const location = useLocation();
  const navigate = useNavigate();

  // View mode: 'projects' or 'my-tasks'
  const [currentView, setCurrentView] = useState(
    location.pathname.includes('/tasks') || location.search.includes('tasks') ? 'my-tasks' : 'projects'
  );

  // Sync route changes
  useEffect(() => {
    if (location.pathname.includes('/tasks') || location.search.includes('tasks')) {
      setCurrentView('my-tasks');
    } else if (location.pathname === '/projects' && !location.search.includes('tasks')) {
      setCurrentView('projects');
    }
  }, [location.pathname, location.search]);

  // My Tasks state
  const [myTasks, setMyTasks] = useState([]);
  const [myTasksLoading, setMyTasksLoading] = useState(false);
  const [myTasksError, setMyTasksError] = useState('');
  const [myTaskStatusFilter, setMyTaskStatusFilter] = useState('all');
  const [myTaskSearch, setMyTaskSearch] = useState('');

  // Project Completion Gate Modal state
  const [showProjectCompletionModal, setShowProjectCompletionModal] = useState(false);
  const [completionStatusLoading, setCompletionStatusLoading] = useState(false);
  const [completionStatus, setCompletionStatus] = useState(null);
  const [projectCompletionNotes, setProjectCompletionNotes] = useState('');
  const [completingProject, setCompletingProject] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState(null);
  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message });
    window.clearTimeout(showFeedback._t);
    showFeedback._t = window.setTimeout(() => setFeedback(null), 4000);
  }, []);

  // Modals
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showSprintModal, setShowSprintModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);

  // Time Tracking / Timesheets state
  const [timeLogs, setTimeLogs] = useState([]);
  const [timeLogsLoading, setTimeLogsLoading] = useState(false);
  const [showTimeLogModal, setShowTimeLogModal] = useState(false);
  const [editingTimeLogId, setEditingTimeLogId] = useState(null);
  const [timeLogForm, setTimeLogForm] = useState({
    taskId: '',
    date: new Date().toISOString().slice(0, 10),
    startTime: '09:00',
    endTime: '11:00',
    durationMinutes: 120,
    description: '',
  });
  const [submittingTimeLog, setSubmittingTimeLog] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberRoleFilter, setMemberRoleFilter] = useState('all');
  const [memberSearch, setMemberSearch] = useState('');

  // Task Completion Modal
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [taskToComplete, setTaskToComplete] = useState(null);
  const [completionNote, setCompletionNote] = useState('');
  const [savingCompletion, setSavingCompletion] = useState(false);

  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editingSprintId, setEditingSprintId] = useState(null);
  const [editingTaskId, setEditingTaskId] = useState(null);

  const [projectForm, setProjectForm] = useState(emptyProjectForm);
  const [sprintForm, setSprintForm] = useState(emptySprintForm);
  const [taskForm, setTaskForm] = useState(emptyTaskForm);
  const [memberForm, setMemberForm] = useState(emptyMemberForm);

  const [savingProject, setSavingProject] = useState(false);
  const [savingSprint, setSavingSprint] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [savingMember, setSavingMember] = useState(false);

  // --- Dashboard Calm UI State ---
  const [allDashboardSprints, setAllDashboardSprints] = useState([]);
  const [allDashboardSprintsLoading, setAllDashboardSprintsLoading] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importDataText, setImportDataText] = useState('');
  const [importingData, setImportingData] = useState(false);
  const [dashboardCategoryFilter, setDashboardCategoryFilter] = useState('all');
  const [showCategoryModal, setShowCategoryModal] = useState({ show: false, title: 'All Projects', filter: 'all' });
  const [categoryModalSearch, setCategoryModalSearch] = useState('');
  const [confirmModalState, setConfirmModalState] = useState({
    show: false,
    title: '',
    message: '',
    confirmLabel: 'Yes, Delete',
    confirmVariant: 'danger-filled',
    loading: false,
    onConfirm: null,
  });

  // --- Selected Project Authorization & Capabilities (NOW AFTER STATE DECLARATIONS) ---
  const currentUserId = user?._id || user?.id;
  const isCurrentProjectPM = Boolean(
    projectDetails && (
      (projectDetails.projectManager?._id && projectDetails.projectManager._id.toString() === currentUserId?.toString()) ||
      (projectDetails.projectManager && projectDetails.projectManager.toString() === currentUserId?.toString())
    )
  );
  const access = useMemo(
    () => buildAccessContext(user, [], userPermissions),
    [user, userPermissions]
  );
  const canCreateProject =
    !isReadOnlyProjectViewer &&
    isRuleAllowed(access, { anyPermissions: ['projects.create', 'project.create'] });
  const canEditProject = (isOwnerOrAdmin || isCurrentProjectPM) && hasPermission('project.update');
  const canDeleteProject = (isOwnerOrAdmin || isCurrentProjectPM) && hasPermission('project.delete');
  const canAddMember = (isOwnerOrAdmin || isCurrentProjectPM) && hasPermission('project.add_member');
  const canRemoveMember = (isOwnerOrAdmin || isCurrentProjectPM) && hasPermission('project.remove_member');
  const canManageSprints = (isOwnerOrAdmin || isCurrentProjectPM) && (hasPermission('project.update') || hasPermission('*'));
  const canManageTasks = (isOwnerOrAdmin || isCurrentProjectPM) && (hasPermission('project.update') || hasPermission('*'));

  // ============================================================
  // Fetchers
  // ============================================================
  const fetchSprints = useCallback(async (projectId) => {
    if (!projectId) return;
    setSprintsLoading(true);
    try {
      const { ok, data } = await getProjectSprintsApi(projectId);
      if (ok && data.success) setSprints(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setSprintsLoading(false);
    }
  }, []);

  const fetchEligiblePMs = useCallback(async () => {
    try {
      const { ok, data } = await getEligiblePMsApi();
      if (ok && data.success) setEligiblePMs(data.data || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const fetchProjectDetails = useCallback(async (id) => {
    if (!id) return;
    setDetailsLoading(true);
    try {
      const { ok, data } = await getProjectDetailsApi(id);
      if (ok && data.success) {
        setProjectDetails(data.data);
      } else {
        showFeedback('danger', data.message || 'Failed to load project details.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Could not reach the server.');
    } finally {
      setDetailsLoading(false);
    }
  }, [showFeedback]);

  const fetchTasks = useCallback(async (projectId, sprintId) => {
    if (!projectId) return;
    setTasksLoading(true);
    try {
      let res;
      if (sprintId && sprintId !== 'all' && sprintId !== 'backlog') {
        res = await getTasksBySprintApi(sprintId);
      } else {
        res = await getTasksByProjectApi(projectId);
      }
      const { ok, data } = res;
      if (ok && data.success) setTasks(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const fetchMyTasks = useCallback(async () => {
    setMyTasksLoading(true);
    setMyTasksError('');
    try {
      const { ok, data } = await getMyTasksApi();
      if (ok && data.success) {
        setMyTasks(data.data || []);
      } else {
        setMyTasksError(data?.message || 'Failed to load your tasks.');
      }
    } catch (e) {
      console.error(e);
      setMyTasksError('Could not reach the server to load your tasks.');
    } finally {
      setMyTasksLoading(false);
    }
  }, []);

  const fetchAllDashboardSprints = useCallback(async (projectList) => {
    if (!projectList || projectList.length === 0) {
      setAllDashboardSprints([]);
      return;
    }
    setAllDashboardSprintsLoading(true);
    try {
      const results = await Promise.allSettled(
        projectList.map(p => getProjectSprintsApi(p._id))
      );
      const combined = [];
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled' && res.value?.data?.success) {
          const list = res.value.data.data || [];
          list.forEach(s => combined.push({ ...s, project: projectList[idx] }));
        }
      });
      setAllDashboardSprints(combined);
    } catch (e) {
      console.error(e);
    } finally {
      setAllDashboardSprintsLoading(false);
    }
  }, []);

  const fetchProjects = useCallback(async (selectIdAfter) => {
    setProjectsLoading(true);
    setProjectsError('');
    try {
      const { ok, data } = isOwnerOrAdmin || isReadOnlyProjectViewer
        ? await getAllProjectsApi()
        : await getMyProjectsApi();
      if (ok && data.success) {
        const list = data.data || [];
        setProjects(list);
        if (selectIdAfter) {
          setSelectedProjectId(selectIdAfter);
        }
        fetchAllDashboardSprints(list);
      } else {
        setProjectsError(data.message || 'Failed to load projects.');
      }
    } catch (e) {
      console.error(e);
      setProjectsError('Could not reach the server. Please check your connection.');
    } finally {
      setProjectsLoading(false);
    }
  }, [isOwnerOrAdmin, isReadOnlyProjectViewer, fetchAllDashboardSprints]);

  // All page-level project feedback uses the global unified StateToast system.
  useEffect(() => {
    if (!feedback?.message) return;
    const type = feedback.type;
    const kind =
      type === 'danger' || type === 'error'
        ? 'error'
        : type === 'warning'
          ? 'warning'
          : type === 'success'
            ? 'success'
            : 'info';
    toast[kind]('Projects', feedback.message);
  }, [feedback]);

  useEffect(() => {
    if (!projectsError) return;
    toast.error('Could not load projects', projectsError, {
      id: 'projects-load-error',
      action: { label: 'Retry', onClick: () => fetchProjects() },
    });
  }, [projectsError, fetchProjects]);

  useEffect(() => {
    if (myTasksError) toast.error('My tasks', myTasksError);
  }, [myTasksError]);

  const handleImportData = async () => {
    if (!importDataText.trim()) {
      showFeedback('warning', 'Please enter valid JSON or CSV data to import.');
      return;
    }
    setImportingData(true);
    try {
      let parsed = [];
      try {
        parsed = JSON.parse(importDataText);
        if (!Array.isArray(parsed)) parsed = [parsed];
      } catch (err) {
        // Simple CSV line parser
        const lines = importDataText.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 1) {
          const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
          for (let i = 1; i < lines.length; i++) {
            const row = lines[i].split(',').map(r => r.trim().replace(/^["']|["']$/g, ''));
            const obj = {};
            headers.forEach((h, idx) => { obj[h] = row[idx] || ''; });
            parsed.push(obj);
          }
        }
      }

      if (parsed.length === 0) {
        showFeedback('warning', 'No valid records found in data.');
        setImportingData(false);
        return;
      }

      let createdCount = 0;
      for (const item of parsed) {
        const payload = {
          projectName: item.projectName || item.name || item.title || `Imported Project ${Date.now()}`,
          description: item.description || 'Imported via dashboard wizard',
          status: item.status || 'Pending',
          priority: item.priority || 'Medium',
          startDate: item.startDate || new Date().toISOString().slice(0, 10),
          endDate: item.endDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        };
        const { ok } = await createProjectApi(payload);
        if (ok) createdCount++;
      }

      showFeedback('success', `Successfully imported ${createdCount} project(s)!`);
      setShowImportModal(false);
      setImportDataText('');
      fetchProjects();
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Failed to import data: ' + e.message);
    } finally {
      setImportingData(false);
    }
  };

  const fetchCompanyUsers = useCallback(async () => {
    setCompanyUsersLoading(true);
    try {
      const { ok, data } = await getCompanyUsersApi();
      if (ok && Array.isArray(data.data)) setCompanyUsers(data.data);
    } catch (e) {
      console.error(e);
    } finally {
      setCompanyUsersLoading(false);
    }
  }, []);

  const fetchProjectReports = useCallback(async (projectId) => {
    if (!projectId) return;
    setReportsLoading(true);
    try {
      const { ok, data } = await getProjectDailyReportsApi(projectId);
      if (ok && data.success) setProjectReports(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    fetchMyTasks();
    fetchCompanyUsers();
    if (isOwnerOrAdmin) fetchEligiblePMs();
  }, [fetchProjects, fetchMyTasks, fetchCompanyUsers, isOwnerOrAdmin, fetchEligiblePMs]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchTimeLogsForProject = useCallback(async (projectTaskList) => {
    if (!projectTaskList || projectTaskList.length === 0) {
      setTimeLogs([]);
      return;
    }
    setTimeLogsLoading(true);
    try {
      const results = await Promise.allSettled(
        projectTaskList.slice(0, 20).map(t => getTimeLogsByTask(t._id))
      );
      const allLogs = [];
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled' && res.value?.data) {
          const list = Array.isArray(res.value.data) ? res.value.data : [];
          list.forEach(l => {
            allLogs.push({ ...l, task: projectTaskList[idx] });
          });
        }
      });
      allLogs.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
      setTimeLogs(allLogs);
    } catch {
      // Non-blocking
    } finally {
      setTimeLogsLoading(false);
    }
  }, []);

  const openLogTimeModal = (task = null, existingLog = null) => {
    if (existingLog) {
      setEditingTimeLogId(existingLog._id);
      setTimeLogForm({
        taskId: getId(existingLog.taskId) || getId(task) || '',
        date: toDateInput(existingLog.date) || new Date().toISOString().slice(0, 10),
        startTime: existingLog.startTime || '09:00',
        endTime: existingLog.endTime || '11:00',
        durationMinutes: existingLog.durationMinutes || 60,
        description: existingLog.description || '',
      });
    } else {
      setEditingTimeLogId(null);
      setTimeLogForm({
        taskId: getId(task) || (tasks.length > 0 ? getId(tasks[0]) : ''),
        date: new Date().toISOString().slice(0, 10),
        startTime: '09:00',
        endTime: '11:00',
        durationMinutes: 120,
        description: '',
      });
    }
    setShowTimeLogModal(true);
  };

  const handleSaveTimeLog = async (e) => {
    e.preventDefault();
    if (!timeLogForm.taskId) {
      showFeedback('warning', 'Please select a task.');
      return;
    }
    setSubmittingTimeLog(true);
    try {
      if (editingTimeLogId) {
        await updateTimeLog(editingTimeLogId, timeLogForm);
        showFeedback('success', 'Time log updated successfully.');
      } else {
        await logTime(timeLogForm);
        showFeedback('success', 'Time log saved successfully.');
      }
      setShowTimeLogModal(false);
      setEditingTimeLogId(null);
      if (tasks.length > 0) {
        fetchTimeLogsForProject(tasks);
      }
    } catch (err) {
      showFeedback('danger', err.message || 'Failed to save time log.');
    } finally {
      setSubmittingTimeLog(false);
    }
  };

  useEffect(() => {
    if (selectedProjectId) {
      fetchProjectDetails(selectedProjectId);
      fetchSprints(selectedProjectId);
      fetchTasks(selectedProjectId, 'all');
      fetchProjectReports(selectedProjectId);
      setSprintFilter('all');
      setTaskStatusFilter('all');
      setTaskAssigneeFilter('all');
      setSelectedMemberFilter('all');
      if (isMobile) setMobileView('detail');
    } else {
      setProjectDetails(null);
      setSprints([]);
      setTasks([]);
      setProjectReports([]);
      setTimeLogs([]);
    }
  }, [selectedProjectId, fetchProjectDetails, fetchSprints, fetchTasks, fetchProjectReports, isMobile]);

  useEffect(() => {
    if (activeTab === 'timetracking' && tasks.length > 0) {
      fetchTimeLogsForProject(tasks);
    }
  }, [activeTab, tasks, fetchTimeLogsForProject]);

  // ============================================================
  // Project Handlers
  // ============================================================
  const openCreateProject = () => {
    if (!canCreateProject) return;
    setEditingProjectId(null);
    setProjectForm(emptyProjectForm);
    if (isOwnerOrAdmin || isProjectManager) fetchEligiblePMs();
    setShowProjectModal(true);
  };

  const openEditProject = (project) => {
    setEditingProjectId(project._id);
    setProjectForm({
      projectName: project.projectName || '',
      description: project.description || '',
      startDate: toDateInput(project.startDate),
      endDate: toDateInput(project.endDate),
      status: project.status || 'Pending',
      projectManager: getId(project.projectManager) || '',
    });
    setShowProjectModal(true);
  };

  const saveProject = async () => {
    if (!projectForm.projectName.trim()) {
      showFeedback('danger', 'Project name is required.');
      return;
    }
    setSavingProject(true);
    try {
      const isEdit = !!editingProjectId;
      const payload = { ...projectForm };
      if (!isEdit && !payload.projectManager && isProjectManager && user) {
        payload.projectManager = user._id || user.id;
      }
      const { ok, data } = isEdit
        ? await updateProjectApi(editingProjectId, payload)
        : await createProjectApi(payload);

      if (ok && data.success) {
        showFeedback('success', isEdit ? 'Project updated successfully.' : 'Project created successfully.');
        setShowProjectModal(false);
        fetchProjects(isEdit ? selectedProjectId : data.data._id);
      } else {
        showFeedback('danger', data.message || 'Failed to save project.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Something went wrong while saving project.');
    } finally {
      setSavingProject(false);
    }
  };

  const deleteProject = (project) => {
    setConfirmModalState({
      show: true,
      title: 'Delete Project',
      message: `Are you sure you want to permanently delete "${project.projectName}"? All associated sprints, task assignments, and time logs will be deleted. This operation cannot be undone.`,
      confirmLabel: 'Yes, Delete Project',
      confirmVariant: 'danger-filled',
      loading: false,
      onConfirm: async () => {
        setConfirmModalState((prev) => ({ ...prev, loading: true }));
        try {
          const { ok, data } = await deleteProjectApi(project._id);
          if (ok && data.success) {
            showFeedback('success', 'Project deleted.');
            if (selectedProjectId === project._id) setSelectedProjectId(null);
            fetchProjects();
            setConfirmModalState((prev) => ({ ...prev, show: false, loading: false }));
          } else {
            showFeedback('danger', data.message || 'Failed to delete project.');
            setConfirmModalState((prev) => ({ ...prev, loading: false }));
          }
        } catch (e) {
          console.error(e);
          showFeedback('danger', 'Something went wrong.');
          setConfirmModalState((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  // ============================================================
  // Sprint Handlers
  // ============================================================
  const openCreateSprint = () => {
    setEditingSprintId(null);
    setSprintForm(emptySprintForm);
    setShowSprintModal(true);
  };

  const openEditSprint = (sprint) => {
    setEditingSprintId(sprint._id);
    setSprintForm({
      sprintName: sprint.sprintName || '',
      startDate: toDateInput(sprint.startDate),
      endDate: toDateInput(sprint.endDate),
      status: sprint.status || 'Planned',
    });
    setShowSprintModal(true);
  };

  const saveSprint = async () => {
    if (!sprintForm.sprintName.trim() || !sprintForm.startDate || !sprintForm.endDate) {
      showFeedback('danger', 'Sprint name, start date, and end date are required.');
      return;
    }
    setSavingSprint(true);
    try {
      const isEdit = !!editingSprintId;
      const body = isEdit ? sprintForm : { ...sprintForm, projectId: selectedProjectId };
      const { ok, data } = isEdit
        ? await updateSprintApi(editingSprintId, body)
        : await createSprintApi(body);

      if (ok && data.success) {
        showFeedback('success', isEdit ? 'Sprint updated.' : 'Sprint created.');
        setShowSprintModal(false);
        fetchSprints(selectedProjectId);
      } else {
        showFeedback('danger', data.message || 'Failed to save sprint.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Something went wrong.');
    } finally {
      setSavingSprint(false);
    }
  };

  const deleteSprint = (sprint) => {
    setConfirmModalState({
      show: true,
      title: 'Delete Sprint',
      message: `Are you sure you want to delete sprint "${sprint.sprintName}"?`,
      confirmLabel: 'Yes, Delete Sprint',
      confirmVariant: 'danger-filled',
      loading: false,
      onConfirm: async () => {
        setConfirmModalState((prev) => ({ ...prev, loading: true }));
        try {
          const { ok, data } = await deleteSprintApi(sprint._id);
          if (ok && data.success) {
            showFeedback('success', 'Sprint deleted.');
            fetchSprints(selectedProjectId);
            fetchTasks(selectedProjectId, sprintFilter);
            setConfirmModalState((prev) => ({ ...prev, show: false, loading: false }));
          } else {
            showFeedback('danger', data.message || 'Failed to delete sprint.');
            setConfirmModalState((prev) => ({ ...prev, loading: false }));
          }
        } catch (e) {
          console.error(e);
          showFeedback('danger', 'Something went wrong.');
          setConfirmModalState((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  // Sprint Lifecycle Handlers (PUT /api/sprint/:id/status & GET /api/task/sprint/:sprintId)
  const handleUpdateSprintStatus = async (sprintId, newStatus) => {
    if (!canManageSprints) {
      showFeedback('danger', 'Only Project Manager or Admin can update sprint status.');
      return;
    }
    try {
      const { ok, data } = await updateSprintStatusApi(sprintId, newStatus);
      if (ok && data.success) {
        showFeedback('success', data.message || `Sprint marked as ${newStatus}.`);
        fetchSprints(selectedProjectId);
        fetchTasks(selectedProjectId, sprintFilter);
      } else {
        showFeedback('danger', data?.message || 'Failed to update sprint status.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Error updating sprint status.');
    }
  };

  const handleSelectSprintTasks = (sprintId) => {
    setSprintFilter(sprintId);
    setActiveTab('tasks');
    fetchTasks(selectedProjectId, sprintId);
  };

  // Safe Project Completion Gate Handlers (GET /completion-status & PUT /complete)
  const openProjectCompletion = async (project) => {
    const projId = project?._id || selectedProjectId;
    if (!projId) return;
    setShowProjectCompletionModal(true);
    setCompletionStatusLoading(true);
    setProjectCompletionNotes('');
    setCompletionStatus(null);
    try {
      const { ok, data } = await getProjectCompletionStatusApi(projId);
      if (ok && data.success) {
        setCompletionStatus(data);
      } else {
        showFeedback('danger', data?.message || 'Failed to check project completion status.');
        setShowProjectCompletionModal(false);
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Error checking project completion status.');
      setShowProjectCompletionModal(false);
    } finally {
      setCompletionStatusLoading(false);
    }
  };

  const handleConfirmCompleteProject = async () => {
    if (!selectedProjectId) return;
    setCompletingProject(true);
    try {
      const { ok, data } = await completeProjectApi(selectedProjectId, {
        completionNotes: projectCompletionNotes,
      });
      if (ok && data.success) {
        showFeedback('success', data.message || 'Project marked as Completed successfully!');
        setShowProjectCompletionModal(false);
        fetchProjectDetails(selectedProjectId);
        fetchProjects(selectedProjectId);
      } else {
        showFeedback('danger', data?.message || 'Failed to complete project.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Error submitting project completion.');
    } finally {
      setCompletingProject(false);
    }
  };

  // ============================================================
  // Task Handlers
  // ============================================================
  const openCreateTask = () => {
    setEditingTaskId(null);
    setTaskForm(emptyTaskForm);
    setShowTaskModal(true);
  };

  const openEditTask = (task) => {
    setEditingTaskId(task._id);
    setTaskForm({
      taskName: task.taskName || '',
      description: task.description || '',
      priority: task.priority || 'Medium',
      dueDate: toDateInput(task.dueDate),
      assignedTo: getId(task.assignedTo) || '',
      sprintId: getId(task.sprintId) || '',
    });
    setShowTaskModal(true);
  };

  const saveTask = async () => {
    if (!taskForm.taskName.trim()) {
      showFeedback('danger', 'Task title is required.');
      return;
    }
    setSavingTask(true);
    try {
      const isEdit = !!editingTaskId;
      const payload = isEdit ? taskForm : {
        ...taskForm,
        projectId: selectedProjectId,
        sprintId: taskForm.sprintId || undefined,
        assignedTo: taskForm.assignedTo || undefined,
      };

      const { ok, data } = isEdit
        ? await updateTaskApi(editingTaskId, payload)
        : await createTaskApi(payload);

      if (ok && data.success) {
        showFeedback('success', isEdit ? 'Task updated.' : 'Task created and assigned.');
        setShowTaskModal(false);
        fetchTasks(selectedProjectId, sprintFilter);
        fetchMyTasks();
      } else {
        showFeedback('danger', data.message || 'Failed to save task.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Something went wrong.');
    } finally {
      setSavingTask(false);
    }
  };

  const quickStatusChange = async (task, newStatus) => {
    if (newStatus === 'Completed') {
      setTaskToComplete(task);
      setCompletionNote('');
      setShowCompletionModal(true);
      return;
    }

    try {
      const { ok, data } = await updateTaskStatusApi(task._id, { status: newStatus });
      if (ok && data.success) {
        showFeedback('success', `Task status changed to ${newStatus}`);
        fetchTasks(selectedProjectId, sprintFilter);
        fetchMyTasks();
      } else {
        showFeedback('danger', data.message || 'Failed to update task status.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Failed to update status.');
    }
  };

  const submitTaskCompletion = async () => {
    if (!taskToComplete) return;
    setSavingCompletion(true);
    try {
      const { ok, data } = await updateTaskStatusApi(taskToComplete._id, {
        status: 'Completed',
        completionNote,
      });
      if (ok && data.success) {
        showFeedback('success', 'Task marked as Completed!');
        setShowCompletionModal(false);
        setTaskToComplete(null);
        fetchTasks(selectedProjectId, sprintFilter);
        fetchMyTasks();
      } else {
        showFeedback('danger', data.message || 'Failed to complete task.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Error submitting task completion.');
    } finally {
      setSavingCompletion(false);
    }
  };

  const deleteTask = (task) => {
    setConfirmModalState({
      show: true,
      title: 'Delete Task',
      message: `Are you sure you want to delete task "${task.taskName}"?`,
      confirmLabel: 'Yes, Delete Task',
      confirmVariant: 'danger-filled',
      loading: false,
      onConfirm: async () => {
        setConfirmModalState((prev) => ({ ...prev, loading: true }));
        try {
          const { ok, data } = await deleteTaskApi(task._id);
          if (ok && data.success) {
            showFeedback('success', 'Task deleted.');
            fetchTasks(selectedProjectId, sprintFilter);
            fetchMyTasks();
            setConfirmModalState((prev) => ({ ...prev, show: false, loading: false }));
          } else {
            showFeedback('danger', data.message || 'Failed to delete task.');
            setConfirmModalState((prev) => ({ ...prev, loading: false }));
          }
        } catch (e) {
          console.error(e);
          showFeedback('danger', 'Something went wrong.');
          setConfirmModalState((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  // ============================================================
  // Member Handlers
  // ============================================================
  const openAddMember = () => {
    setMemberForm(emptyMemberForm);
    setMemberRoleFilter('all');
    setMemberSearch('');
    fetchCompanyUsers();
    setShowMemberModal(true);
  };

  const addMember = async () => {
    if (!memberForm.newMemberId) {
      showFeedback('danger', 'Please select a user to add.');
      return;
    }
    setSavingMember(true);
    try {
      const { ok, data } = await addProjectMemberApi({
        projectId: selectedProjectId,
        newMemberId: memberForm.newMemberId,
      });

      if (ok && data.success) {
        showFeedback('success', 'Team member added.');
        setShowMemberModal(false);
        fetchProjectDetails(selectedProjectId);
        fetchProjects();
      } else {
        showFeedback('danger', data.message || 'Failed to add member.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Something went wrong.');
    } finally {
      setSavingMember(false);
    }
  };

  const removeMember = (member) => {
    setConfirmModalState({
      show: true,
      title: 'Remove Team Member',
      message: `Are you sure you want to remove ${getDisplayName(member)} from this project?`,
      confirmLabel: 'Remove Member',
      confirmVariant: 'danger-filled',
      loading: false,
      onConfirm: async () => {
        setConfirmModalState((prev) => ({ ...prev, loading: true }));
        try {
          const { ok, data } = await removeProjectMemberApi({
            projectId: selectedProjectId,
            memberId: member._id,
            memberRole: member.roleKey,
          });
          if (ok && data.success) {
            showFeedback('success', 'Member removed.');
            fetchProjectDetails(selectedProjectId);
            fetchProjects();
            setConfirmModalState((prev) => ({ ...prev, show: false, loading: false }));
          } else {
            showFeedback('danger', data.message || 'Failed to remove member.');
            setConfirmModalState((prev) => ({ ...prev, loading: false }));
          }
        } catch (e) {
          console.error(e);
          showFeedback('danger', 'Something went wrong.');
          setConfirmModalState((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  // ============================================================
  // Daily Report Handlers
  // ============================================================
  const submitProjectDailyReport = async (e) => {
    e.preventDefault();
    if (!dailyReportForm.description.trim()) {
      showFeedback('danger', 'Work details/description are required for Daily Report.');
      return;
    }
    setSubmittingReport(true);
    try {
      const payload = {
        ...dailyReportForm,
        projectId: selectedProjectId,
        title: dailyReportForm.title.trim() || 'Work Update',
      };
      const { ok, data } = await submitDailyReportApi(payload);
      if (ok && data.success) {
        showFeedback('success', 'Daily Report submitted successfully for this project!');
        setDailyReportForm(emptyDailyReportForm);
        fetchProjectReports(selectedProjectId);
      } else {
        showFeedback('danger', data.message || 'Failed to submit Daily Report.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Error submitting Daily Report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleAddComment = async (reportId) => {
    const text = (commentTextMap[reportId] || '').trim();
    if (!text) return;

    setSubmittingCommentMap(prev => ({ ...prev, [reportId]: true }));
    try {
      const { ok, data } = await addDailyReportCommentApi(reportId, text);
      if (ok && data.success) {
        setCommentTextMap(prev => ({ ...prev, [reportId]: '' }));
        fetchProjectReports(selectedProjectId);
      } else {
        showFeedback('danger', data.message || 'Failed to post comment.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('danger', 'Error posting comment.');
    } finally {
      setSubmittingCommentMap(prev => ({ ...prev, [reportId]: false }));
    }
  };

  // ============================================================
  // Derived Data
  // ============================================================
  const projectMembers = projectDetails ? [
    ...(projectDetails.projectManager ? [{ ...projectDetails.projectManager, roleLabel: 'Project Manager', roleKey: 'projectManager' }] : []),
    ...(projectDetails.teamLeads || []).filter(m => m.userId).map(m => ({ ...m.userId, roleLabel: 'Team Lead', roleKey: 'teamLeads' })),
    ...(projectDetails.softwareDevelopers || []).filter(m => m.userId).map(m => ({ ...m.userId, roleLabel: 'Software Developer', roleKey: 'softwareDevelopers' })),
    ...(projectDetails.interns || []).filter(m => m.userId).map(m => ({ ...m.userId, roleLabel: 'Intern', roleKey: 'interns' })),
  ] : [];

  const memberIds = new Set(projectMembers.map(m => m._id));
  const availableUsers = companyUsers.filter(u => !memberIds.has(u._id));
  const availableRoles = extractUniqueEmployeeRoles(availableUsers);
  const filteredAvailableUsers = availableUsers.filter((user) =>
    matchesEmployeeSearchAndRole(user, memberSearch, memberRoleFilter)
  );

  const filteredTasks = tasks.filter(t => {
    const sid = getId(t.sprintId);
    const sprintMatch = sprintFilter === 'all'
      ? true
      : sprintFilter === 'backlog'
        ? !sid
        : sid === sprintFilter;
    const statusMatch = taskStatusFilter === 'all' ? true : t.status === taskStatusFilter;
    const assigneeMatch = taskAssigneeFilter === 'all'
      ? true
      : taskAssigneeFilter === 'me'
        ? (t.assignedTo && getId(t.assignedTo) === user?.id)
        : (t.assignedTo && getId(t.assignedTo) === taskAssigneeFilter);
    return sprintMatch && statusMatch && assigneeMatch;
  });

  const filteredMyTasks = myTasks.filter(t => {
    const statusMatch = myTaskStatusFilter === 'all' ? true : t.status === myTaskStatusFilter;
    const q = myTaskSearch.trim().toLowerCase();
    const searchMatch = !q
      ? true
      : (t.taskName?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.projectId?.projectName?.toLowerCase().includes(q) ||
        t.sprintId?.sprintName?.toLowerCase().includes(q));
    return statusMatch && searchMatch;
  });

  const filteredProjects = useMemo(() => {
    let list = projects;
    if (dashboardCategoryFilter === 'ended') {
      list = list.filter(p => p.status === 'Completed');
    } else if (dashboardCategoryFilter === 'running') {
      list = list.filter(p => p.status === 'In Progress');
    } else if (dashboardCategoryFilter === 'pending') {
      list = list.filter(p => p.status === 'Pending' || p.status === 'On Hold');
    }
    if (!projectSearch.trim()) return list;
    const q = projectSearch.toLowerCase();
    return list.filter(p =>
      p.projectName?.toLowerCase().includes(q) ||
      p.status?.toLowerCase().includes(q) ||
      (p.projectManager && getDisplayName(p.projectManager).toLowerCase().includes(q))
    );
  }, [projects, dashboardCategoryFilter, projectSearch]);

  const categoryModalProjects = useMemo(() => {
    let list = projects;
    if (showCategoryModal.filter === 'ended') {
      list = list.filter(p => p.status === 'Completed');
    } else if (showCategoryModal.filter === 'running') {
      list = list.filter(p => p.status === 'In Progress');
    } else if (showCategoryModal.filter === 'pending') {
      list = list.filter(p => p.status === 'Pending' || p.status === 'On Hold');
    }
    if (!categoryModalSearch.trim()) return list;
    const q = categoryModalSearch.toLowerCase();
    return list.filter(p =>
      p.projectName?.toLowerCase().includes(q) ||
      p.status?.toLowerCase().includes(q) ||
      (p.projectManager && getDisplayName(p.projectManager).toLowerCase().includes(q))
    );
  }, [projects, showCategoryModal.filter, categoryModalSearch]);

  const endedProjectsCount = useMemo(() => {
    return projects.filter(p => p.status === 'Completed').length;
  }, [projects]);
  const runningProjectsCount = useMemo(() => projects.filter(p => p.status === 'In Progress').length, [projects]);
  const pendingProjectsCount = useMemo(() => projects.filter(p => p.status === 'Pending' || p.status === 'On Hold').length, [projects]);
  const progressPercent = useMemo(() => projects.length > 0 ? Math.round((endedProjectsCount / projects.length) * 100) : 0, [projects, endedProjectsCount]);

  const weeklyAnalyticsData = useMemo(() => {
    const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const counts = [0, 0, 0, 0, 0, 0, 0];

    projects.forEach((p) => {
      if (p.createdAt) {
        const d = new Date(p.createdAt).getDay();
        if (!isNaN(d)) counts[d] += 1;
      }
      if (p.endDate) {
        const d = new Date(p.endDate).getDay();
        if (!isNaN(d)) counts[d] += 1;
      }
    });

    myTasks.forEach((t) => {
      if (t.createdAt) {
        const d = new Date(t.createdAt).getDay();
        if (!isNaN(d)) counts[d] += 1;
      }
      if (t.dueDate) {
        const d = new Date(t.dueDate).getDay();
        if (!isNaN(d)) counts[d] += 1;
      }
    });

    const max = Math.max(...counts, 1);
    const todayIndex = new Date().getDay();

    return days.map((day, idx) => {
      const count = counts[idx];
      const height = count > 0 ? Math.min(150, Math.max(45, Math.round(40 + (count / max) * 105))) : 40;
      const isToday = idx === todayIndex;
      return {
        day,
        count,
        height,
        isToday,
        isHatched: count === 0 && !isToday,
      };
    });
  }, [projects, myTasks]);

  const filteredReports = projectReports.filter(r => {
    if (selectedMemberFilter === 'all') return true;
    const reporterId = getId(r.submittedBy);
    return reporterId === selectedMemberFilter;
  });

  const getSprintName = (sprintId) => {
    const sid = getId(sprintId);
    if (!sid) return null;
    const s = sprints.find(sp => sp._id === sid);
    return s ? s.sprintName : null;
  };

  const taskCounts = {
    total: tasks.length,
    completed: tasks.filter(t => t.status === 'Completed').length,
  };

  // Badges
  const getPriorityBadge = (priority) => {
    switch ((priority || '').toLowerCase()) {
      case 'critical': return <Badge bg="dark">Critical</Badge>;
      case 'high': return <Badge bg="danger">High</Badge>;
      case 'medium': return <Badge bg="warning" text="dark">Medium</Badge>;
      case 'low': return <Badge bg="info">Low</Badge>;
      default: return <Badge bg="secondary">Unknown</Badge>;
    }
  };

  // Project-status → pill map. Same lowercase matching, colors, classes,
  // text formatting and Unknown fallback as the previous inline switch.
  // (getPriorityBadge below is a separate vocabulary — intentionally untouched.)
  const PROJECT_STATUS_MAP = {
    completed: { bg: "success", label: "Completed" },
    'in progress': { bg: "primary" },
    active: { bg: "primary" },
    testing: { bg: "info", text: "dark", label: "Testing" },
    planned: { bg: "warning", className: "text-dark" },
    pending: { bg: "warning", className: "text-dark" },
    'to do': { bg: "warning", className: "text-dark" },
    'on hold': { bg: "secondary", label: "On Hold" },
  };
  const PROJECT_STATUS_DEFAULT = { bg: "secondary" };

  const getStatusBadge = (status) => (
    <StatusBadge
      status={status}
      map={PROJECT_STATUS_MAP}
      normalize="lower"
      defaultEntry={PROJECT_STATUS_DEFAULT}
      className="rounded-pill px-3"
      fallbackLabel="Unknown"
    />
  );

  const selectProject = (project) => setSelectedProjectId(project._id);
  const backToList = () => setMobileView('list');

  const showList = !isMobile || mobileView === 'list';
  const showDetail = !isMobile || mobileView === 'detail';

  return (
    <PageShell className="pm-page-shell">

      {/* SVG Definitions for Bar Chart and Donut Gauge Patterns */}
      <svg width="0" height="0" className="d-none">
        <defs>
          <pattern id="diagonalHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--color-secondary-text, #C7BFB5)" strokeWidth="2.5" />
          </pattern>
          <pattern id="diagonalHatchDark" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--color-primary-dark)" strokeWidth="2.5" />
          </pattern>
        </defs>
      </svg>

      {/* ── TOP HEADER ── */}
      <div className="placeholder-breadcrumb mb-2">
        <a href="/dashboard" className="text-decoration-none text-muted">Dashboard</a>
        <span className="mx-1 text-muted">/</span>
        <span className="text-dark fw-semibold">Projects & Delivery</span>
      </div>

      <PageHeader
        title="Projects & Delivery"
        subtitle="Everything your team is shipping, in one calm place."
        actions={
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {canCreateProject && (
              <Button
                variant="primary"
                className="pm-btn-dark-pill"
                onClick={openCreateProject}
              >
                <FaPlus size={11} /> Add Project
              </Button>
            )}

          </div>
        }
      />

      {currentView === 'projects' ? (
        !selectedProjectId ? (
          /* ===================================================================
             MAIN CALM DASHBOARD (MATCHING ATTACHED REFERENCE UI EXACTLY)
             =================================================================== */
          <div className="d-flex flex-column gap-3">
            {/* ROW 1: TOP 4 METRIC CARDS */}
            <Row className="g-3">
              {/* 1. Total Projects (Accessible Button Card) */}
              <Col xs={12} sm={6} lg={3}>
                <button
                  type="button"
                  className={`pm-metric-card text-start w-100 border-0 ${dashboardCategoryFilter === 'all' ? 'pm-metric-selected' : ''}`}
                  onClick={() => {
                    setDashboardCategoryFilter('all');
                    setShowCategoryModal({ show: true, title: 'All Registered Projects', filter: 'all' });
                  }}
                  aria-label={`Total Projects: ${projects.length} registered. Click to view all projects`}
                >
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="pm-metric-title">Total Projects</span>
                    <span className="pm-metric-arrow-btn" aria-hidden="true">
                      <FiArrowUpRight size={14} />
                    </span>
                  </div>
                  <div>
                    <h3 className="pm-metric-value">{projects.length}</h3>
                    <div className="pm-metric-badge">
                      <span className="pm-metric-tag-num">{projects.length}</span>
                      <span>Total Registered</span>
                    </div>
                  </div>
                </button>
              </Col>

              {/* 2. Ended Projects */}
              <Col xs={12} sm={6} lg={3}>
                <button
                  type="button"
                  className={`pm-metric-card text-start w-100 border-0 ${dashboardCategoryFilter === 'ended' ? 'pm-metric-selected' : ''}`}
                  onClick={() => {
                    setDashboardCategoryFilter('ended');
                    setShowCategoryModal({ show: true, title: 'Ended / Completed Projects', filter: 'ended' });
                  }}
                  aria-label={`Ended Projects: ${endedProjectsCount} completed. Click to view completed projects`}
                >
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="pm-metric-title">Ended Projects</span>
                    <span className="pm-metric-arrow-btn" aria-hidden="true">
                      <FiArrowUpRight size={14} />
                    </span>
                  </div>
                  <div>
                    <h3 className="pm-metric-value">{endedProjectsCount}</h3>
                    <div className="pm-metric-badge">
                      <span className="pm-metric-tag-num">{endedProjectsCount}</span>
                      <span>Completed Projects</span>
                    </div>
                  </div>
                </button>
              </Col>

              {/* 3. Running Projects */}
              <Col xs={12} sm={6} lg={3}>
                <button
                  type="button"
                  className={`pm-metric-card text-start w-100 border-0 ${dashboardCategoryFilter === 'running' ? 'pm-metric-selected' : ''}`}
                  onClick={() => {
                    setDashboardCategoryFilter('running');
                    setShowCategoryModal({ show: true, title: 'Running / In Progress Projects', filter: 'running' });
                  }}
                  aria-label={`Running Projects: ${runningProjectsCount} in active progress. Click to view running projects`}
                >
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="pm-metric-title">Running Projects</span>
                    <span className="pm-metric-arrow-btn" aria-hidden="true">
                      <FiArrowUpRight size={14} />
                    </span>
                  </div>
                  <div>
                    <h3 className="pm-metric-value">{runningProjectsCount}</h3>
                    <div className="pm-metric-badge">
                      <span className="pm-metric-tag-num">{runningProjectsCount}</span>
                      <span>In Active Progress</span>
                    </div>
                  </div>
                </button>
              </Col>

              {/* 4. Pending Projects */}
              <Col xs={12} sm={6} lg={3}>
                <button
                  type="button"
                  className={`pm-metric-card text-start w-100 border-0 ${dashboardCategoryFilter === 'pending' ? 'pm-metric-selected' : ''}`}
                  onClick={() => {
                    setDashboardCategoryFilter('pending');
                    setShowCategoryModal({ show: true, title: 'Pending / Review Projects', filter: 'pending' });
                  }}
                  aria-label={`Pending Projects: ${pendingProjectsCount} awaiting review. Click to view pending projects`}
                >
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="pm-metric-title">Pending Projects</span>
                    <span className="pm-metric-arrow-btn" aria-hidden="true">
                      <FiArrowUpRight size={14} />
                    </span>
                  </div>
                  <div>
                    <h3 className="pm-metric-value">{pendingProjectsCount}</h3>
                    <div className="pm-metric-badge text-muted">
                      <span>{pendingProjectsCount > 0 ? `${pendingProjectsCount} Awaiting review` : 'No pending reviews'}</span>
                    </div>
                  </div>
                </button>
              </Col>
            </Row>

            {/* ROW 2: PROJECT ANALYTICS (LEFT) | SPRINTS (MIDDLE) | PROJECT LIST (RIGHT) */}
            <Row className="g-3">
              {/* Project Analytics Capsule Chart */}
              <Col xs={12} lg={6}>
                <div className="pm-card-box">
                  <div className="pm-card-box-header">
                    <h4 className="pm-card-box-title">Project Analytics</h4>
                  </div>

                  {/* Weekly Capsule Bars (Dynamic from Real Data) */}
                  <div className="pm-chart-wrap">
                    {weeklyAnalyticsData.map((item, idx) => (
                      <div key={item.day + idx} className="pm-chart-col">
                        {item.isToday && (
                          <div className="pm-chart-tooltip-bubble">{progressPercent}%</div>
                        )}
                        <svg width="34" height={item.height} className="pm-chart-pill-bar">
                          <rect
                            x="0"
                            y="0"
                            width="34"
                            height={item.height}
                            rx="17"
                            fill={
                              item.isToday
                                ? 'var(--color-primary)'
                                : item.count > 0
                                  ? 'var(--color-primary-dark)'
                                  : 'url(#diagonalHatch)'
                            }
                          />
                        </svg>
                        <span className="pm-chart-day-label">{item.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Col>

              {/* Sprints Widget (Showing Real Sprints, No Dummy Meeting, Theme Styled) */}
              <Col xs={12} md={6} lg={3}>
                <div className="pm-card-box">
                  <div className="pm-sprints-box">
                    <div className="pm-card-box-header mb-2">
                      <div className="d-flex align-items-center gap-2">
                        <h4 className="pm-card-box-title">Sprints</h4>
                        {allDashboardSprints.length > 0 && (
                          <Badge className="pm-theme-badge rounded-pill">
                            {allDashboardSprints.length}
                          </Badge>
                        )}
                      </div>
                      {((projects.length > 0 && canManageSprints) || (projects.length === 0 && canCreateProject)) && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={FaPlus}
                          onClick={() => {
                            if (projects.length > 0) {
                              selectProject(projects[0]);
                              setActiveTab('sprints');
                            } else {
                              openCreateProject();
                            }
                          }}
                        >
                          New Sprint
                        </Button>
                      )}
                    </div>

                    {allDashboardSprints.length > 0 ? (
                      <div className="pm-sprints-list-wrap">
                        {allDashboardSprints.slice(0, 3).map((sprint, sIdx) => (
                          <div
                            key={sprint._id || sIdx}
                            className="pm-sprint-card-item"
                            onClick={() => {
                              const p = sprint.project || projects.find(pr => pr._id === getId(sprint.projectId));
                              if (p) selectProject(p);
                              setActiveTab('sprints');
                            }}
                          >
                            <div className="d-flex justify-content-between align-items-start mb-1">
                              <h6 className="pm-sprint-item-title mb-0 text-truncate" style={{ maxWidth: '140px' }}>
                                {sprint.sprintName}
                              </h6>
                              <span className={`pm-collab-badge ${sprint.status === 'Completed' ? 'pm-badge-completed' : sprint.status === 'Active' ? 'pm-badge-progress' : 'pm-badge-pending'
                                }`}>
                                {sprint.status || 'Active'}
                              </span>
                            </div>
                            <p className="pm-sprint-item-proj mb-1 text-truncate">
                              {sprint.project?.projectName || (sprint.projectId?.projectName) || 'Active Project'}
                            </p>
                            <div className="d-flex justify-content-between align-items-center">
                              <span className="pm-sprint-item-dates">
                                {sprint.startDate ? `${formatDate(sprint.startDate)} – ${formatDate(sprint.endDate)}` : 'Active Sprint'}
                              </span>
                              <span className="pm-sprint-item-link d-inline-flex align-items-center gap-1">
                                <span>View Sprints</span>
                                <LuArrowRight size={13} aria-hidden="true" />
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="pm-empty-sprint-state">
                        <p className="text-muted small mb-3">No active sprints currently scheduled.</p>
                      </div>
                    )}
                  </div>
                </div>
              </Col>

              {/* Project Mini List (Real Data Only) */}
              <Col xs={12} md={6} lg={3}>
                <div className="pm-card-box">
                  <div className="pm-card-box-header">
                    <div className="d-flex align-items-center gap-2">
                      <h4 className="pm-card-box-title">
                        Projects {dashboardCategoryFilter !== 'all' && (
                          <span className="small fw-normal text-muted">
                            ({dashboardCategoryFilter === 'ended' ? 'Ended' : dashboardCategoryFilter === 'running' ? 'Running' : 'Pending'})
                          </span>
                        )}
                      </h4>
                      {dashboardCategoryFilter !== 'all' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="p-0 text-decoration-none small"
                          style={{ fontSize: '0.72rem', color: 'var(--color-primary)' }}
                          onClick={() => setDashboardCategoryFilter('all')}
                        >
                          Show All
                        </Button>
                      )}
                    </div>
                  </div>

                  {filteredProjects.length > 0 ? (
                    <div className="pm-project-mini-list">
                      {filteredProjects.slice(0, 6).map((item, idx) => {
                        const ProjectBadgeIcons = [LuLayers, LuCircle, LuPlus, LuActivity, LuFolder, LuLayers];
                        const bgs = ['#EAF0FC', '#E6F6F0', '#FEF3F2', '#FFFBEB', '#F3E8FF', '#ECFDF5'];
                        const cols = ['#2563EB', '#059669', '#E11D48', '#D97706', '#9333EA', '#10B981'];
                        const iconBg = bgs[idx % bgs.length];
                        const iconCol = cols[idx % cols.length];
                        const BadgeIcon = ProjectBadgeIcons[idx % ProjectBadgeIcons.length];

                        return (
                          <div
                            key={item._id || idx}
                            className="pm-project-mini-item"
                            onClick={() => selectProject(item)}
                          >
                            <div className="pm-mini-badge-icon" style={{ backgroundColor: iconBg, color: iconCol, fontWeight: 'bold' }}>
                              <BadgeIcon size={14} aria-hidden="true" />
                            </div>
                            <div className="flex-grow-1 min-w-0">
                              <p className="pm-mini-project-name text-truncate">{item.projectName}</p>
                              <p className="pm-mini-project-due">
                                Due: {item.endDate ? formatDate(item.endDate) : 'No due date'}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="d-flex flex-column align-items-center justify-content-center py-4 text-center">
                      <p className="text-muted small mb-2">No projects created yet.</p>
                    </div>
                  )}
                </div>
              </Col>
            </Row>

            {/* ROW 3: TEAM COLLABORATION (LEFT) | PROJECT PROGRESS GAUGE (MIDDLE) | TIME TRACKER (RIGHT) */}
            <Row className="g-3">
              {/* Team Collaboration (Real Company Members) */}
              <Col xs={12} lg={7}>
                <div className="pm-card-box">
                  <div className="pm-card-box-header">
                    <h4 className="pm-card-box-title">Team Collaboration</h4>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={FaPlus}
                      onClick={openAddMember}
                    >
                      Add Member
                    </Button>
                  </div>

                  {companyUsers.length > 0 ? (
                    <div className="pm-collab-list">
                      {companyUsers.slice(0, 5).map((member, i) => {
                        const avatarColors = [
                          { bg: '#FDEAE4', color: '#D9534F' },
                          { bg: '#E4F4EC', color: '#2E7D32' },
                          { bg: '#EBF1FA', color: '#3366CC' },
                          { bg: '#FEF3E2', color: '#D97706' },
                          { bg: '#F3E8FF', color: '#9333EA' },
                        ];
                        const ac = avatarColors[i % avatarColors.length];
                        const roleMeta = getEmployeeRoleMeta(member);
                        const designation = typeof member.designation === 'object'
                          ? member.designation.designationName || member.designation.name
                          : member.designation;
                        const status = member.status || (member.isActive ? 'Active' : 'Active');

                        return (
                          <div key={member._id || i} className="pm-collab-item">
                            <div className="d-flex align-items-center gap-3 min-w-0 flex-grow-1">
                              <div className="pm-collab-avatar" style={{ backgroundColor: ac.bg, color: ac.color }}>
                                {getInitials(member)}
                              </div>
                              <div className="min-w-0">
                                <p className="pm-collab-name text-truncate">{getDisplayName(member)}</p>
                                <div className="d-flex align-items-center gap-2 flex-wrap">
                                  <span className={`employee-role-badge employee-role-badge--${roleMeta.tier}`}>
                                    {roleMeta.label}
                                  </span>
                                  {designation && <span className="pm-collab-task text-truncate">{designation}</span>}
                                </div>
                              </div>
                            </div>
                            <span className={`pm-collab-badge ${status === 'Active' ? 'pm-badge-completed' : 'pm-badge-progress'
                              }`}>
                              {status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="d-flex flex-column align-items-center justify-content-center py-4 text-center">
                      <p className="text-muted small mb-0">No team members registered yet.</p>
                    </div>
                  )}
                </div>
              </Col>

              {/* Project Progress Semi-Gauge Donut (Real Statistics) */}
              <Col xs={12} lg={5}>
                <div className="pm-card-box">
                  <div className="pm-card-box-header mb-1">
                    <h4 className="pm-card-box-title">Project Progress</h4>
                  </div>

                  <div className="pm-progress-wrap py-2">
                    <svg width="220" height="130" viewBox="0 0 220 130">
                      {/* Background base arc */}
                      <path
                        d="M 25 115 A 85 85 0 0 1 195 115"
                        fill="none"
                        stroke="#E2E8E5"
                        strokeWidth="26"
                        strokeLinecap="round"
                      />
                      {/* Completed arc */}
                      <path
                        d="M 25 115 A 85 85 0 0 1 155 45"
                        fill="none"
                        stroke="var(--color-primary-dark)"
                        strokeWidth="26"
                        strokeLinecap="round"
                      />
                      {/* In Progress arc */}
                      <path
                        d="M 25 115 A 85 85 0 0 1 90 35"
                        fill="none"
                        stroke="var(--color-primary)"
                        strokeWidth="26"
                        strokeLinecap="round"
                      />
                      {/* Hatched pending arc */}
                      <path
                        d="M 160 50 A 85 85 0 0 1 195 115"
                        fill="none"
                        stroke="url(#diagonalHatchDark)"
                        strokeWidth="26"
                        strokeLinecap="round"
                      />
                    </svg>

                    <div className="pm-gauge-center-text">
                      <span className="pm-gauge-percent">{progressPercent}%</span>
                      <p className="pm-gauge-label mb-0">Project Ended</p>
                    </div>

                    <div className="pm-gauge-legend">
                      <div className="pm-legend-item">
                        <span className="pm-legend-dot" style={{ background: 'var(--color-primary-dark)' }} />
                        <span>{endedProjectsCount} Completed</span>
                      </div>
                      <div className="pm-legend-item">
                        <span className="pm-legend-dot" style={{ background: 'var(--color-primary)' }} />
                        <span>{runningProjectsCount} In Progress</span>
                      </div>
                      <div className="pm-legend-item">
                        <span className="pm-legend-dot" style={{ background: 'var(--color-secondary-text, #C7BFB5)' }} />
                        <span>{pendingProjectsCount} Pending</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Col>
            </Row>
          </div>
        ) : (
          /* ===================================================================
             SELECTED PROJECT DETAIL WORKSPACE
             =================================================================== */
          <div className="d-flex flex-column gap-3">
            {/* Top Navigation Back to Calm Dashboard */}
            <div className="d-flex justify-content-between align-items-center bg-white p-3 rounded-4 border shadow-sm flex-wrap gap-2">
              <Button
                variant="secondary"
                className="d-flex align-items-center gap-2 rounded-pill border px-3 py-1 fw-bold text-dark"
                onClick={() => setSelectedProjectId(null)}
              >
                <FaArrowLeft /> Back to Dashboard
              </Button>
              <div className="d-flex align-items-center gap-2">
                <h5 className="fw-bold mb-0 text-dark">{projectDetails?.projectName || 'Project Workspace'}</h5>
                {projectDetails && getStatusBadge(projectDetails.status)}
              </div>
            </div>

            <Row className="g-3">
              {/* Project Workspace Details */}
              <Col xs={12}>
                {detailsLoading && !projectDetails && (
                  <div className="d-flex justify-content-center py-5">
                    <LoadingSpinner className="pm-spinner" />
                  </div>
                )}

                {projectDetails && (
                  <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
                    {/* Workspace Top Navigation Tabs */}
                    <div className="pm-top-nav-bar">
                      <Nav variant="pills" className="pm-nav-pills-custom no-scrollbar">
                        <Nav.Item>
                          <Nav.Link eventKey="overview" className="pm-nav-link">
                            Overview
                          </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                          <Nav.Link eventKey="tasks" className="pm-nav-link">
                            Tasks
                          </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                          <Nav.Link eventKey="members" className="pm-nav-link">
                            Members
                          </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                          <Nav.Link eventKey="sprints" className="pm-nav-link">
                            Sprints
                          </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                          <Nav.Link eventKey="reports" className="pm-nav-link">
                            Reports
                          </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                          <Nav.Link eventKey="timetracking" className="pm-nav-link">
                            Timesheets
                          </Nav.Link>
                        </Nav.Item>
                      </Nav>
                    </div>

                    {/* 2. SELECTED PROJECT HEADER (DIRECTLY BELOW NAVIGATION) */}
                    <div className="pm-selected-project-header">
                      <div className="pm-project-title-row">
                        <div className="d-flex align-items-center gap-2 flex-wrap">
                          <h5 className="pm-project-title-text mb-0">{projectDetails.projectName}</h5>
                          {getStatusBadge(projectDetails.status)}
                        </div>

                        <div className="d-flex align-items-center gap-2">
                          {canEditProject && projectDetails.status !== 'Completed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="rounded-pill py-0 px-2 micro-text fw-bold d-flex align-items-center gap-1"
                              onClick={() => openProjectCompletion(projectDetails)}
                              title="Verify tasks and complete project"
                            >
                              <FaCheckCircle size={11} /> Complete Project
                            </Button>
                          )}

                          {(canEditProject || canDeleteProject) && (
                            <Dropdown align="end">
                              <Dropdown.Toggle as={Button} variant="secondary" size="sm" className="pm-icon-btn p-1 text-muted border-0 shadow-none" title="Project Actions">
                                <FaEllipsisV size={14} />
                              </Dropdown.Toggle>
                              <Dropdown.Menu>
                                {canEditProject && projectDetails.status !== 'Completed' && (
                                  <Dropdown.Item onClick={() => openProjectCompletion(projectDetails)} className="d-flex align-items-center gap-2 text-success">
                                    <FaCheckCircle /> Complete Project
                                  </Dropdown.Item>
                                )}
                                {canEditProject && (
                                  <Dropdown.Item onClick={() => openEditProject(projectDetails)} className="d-flex align-items-center gap-2">
                                    <FaEdit /> Edit Project
                                  </Dropdown.Item>
                                )}
                                {canDeleteProject && (
                                  <Dropdown.Item onClick={() => deleteProject(projectDetails)} className="d-flex align-items-center gap-2 text-danger">
                                    <FaTrash /> Delete Project
                                  </Dropdown.Item>
                                )}
                              </Dropdown.Menu>
                            </Dropdown>
                          )}
                        </div>
                      </div>

                      <div className="pm-project-meta-line">
                        <span><strong>Manager:</strong> {projectDetails.projectManager ? getDisplayName(projectDetails.projectManager) : 'Unassigned'}</span>
                        <span>|</span>
                        <span>{formatDate(projectDetails.startDate)} — {formatDate(projectDetails.endDate)}</span>
                      </div>
                    </div>

                    {/* 3. SELECTED TAB CONTENT (BELOW HEADER) */}
                    <Tab.Content>
                      {/* PROJECT OVERVIEW TAB */}
                      <Tab.Pane eventKey="overview">
                        <Card className="border-0 shadow-sm mb-3">
                          <Card.Body className="p-3">
                            <h6 className="fw-bold mb-3 text-uppercase small text-muted">Project Overview & Metrics</h6>
                            <Row className="g-2 mb-3">
                              <Col xs={4}>
                                <div className="p-2 border rounded text-center bg-light">
                                  <div className="fw-bold text-primary fs-5">{projectMembers.length}</div>
                                  <div className="text-muted micro-text">Members</div>
                                </div>
                              </Col>
                              <Col xs={4}>
                                <div className="p-2 border rounded text-center bg-light">
                                  <div className="fw-bold text-primary fs-5">{sprints.length}</div>
                                  <div className="text-muted micro-text">Sprints</div>
                                </div>
                              </Col>
                              <Col xs={4}>
                                <div className="p-2 border rounded text-center bg-light">
                                  <div className="fw-bold text-primary fs-5">{taskCounts.completed}/{taskCounts.total}</div>
                                  <div className="text-muted micro-text">Tasks Done</div>
                                </div>
                              </Col>
                            </Row>
                            <div className="table-responsive">
                              <Table hover className="align-middle mb-0 small">
                                <tbody>
                                  <tr>
                                    <td className="fw-bold text-muted w-25">Project Manager</td>
                                    <td>{projectDetails.projectManager ? getDisplayName(projectDetails.projectManager) : <span className="text-muted">Unassigned</span>}</td>
                                  </tr>
                                  <tr>
                                    <td className="fw-bold text-muted">Status</td>
                                    <td>{getStatusBadge(projectDetails.status)}</td>
                                  </tr>
                                  <tr>
                                    <td className="fw-bold text-muted">Timeline</td>
                                    <td>{formatDate(projectDetails.startDate)} — {formatDate(projectDetails.endDate)}</td>
                                  </tr>
                                  <tr>
                                    <td className="fw-bold text-muted">Description</td>
                                    <td>{projectDetails.description || 'No description provided.'}</td>
                                  </tr>
                                </tbody>
                              </Table>
                            </div>
                          </Card.Body>
                        </Card>
                      </Tab.Pane>

                      {/* 2. TASKS TAB */}
                      <Tab.Pane eventKey="tasks">
                        <Card className="border-0 shadow-sm mb-3">
                          <Card.Body className="p-3">
                            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                              <h6 className="fw-bold mb-0 text-uppercase small text-muted">Tasks</h6>
                              {canManageTasks && (
                                <Button
                                  size="sm" variant="outline" className="pm-outline-btn d-flex align-items-center gap-1 rounded-pill"
                                  onClick={openCreateTask}
                                >
                                  <FaPlus size={12} /> New Task
                                </Button>
                              )}
                            </div>

                            <Row className="g-2 mb-3">
                              <Col xs={12} sm={4}>
                                <Form.Select
                                  size="sm"
                                  className="shadow-none"
                                  value={sprintFilter}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setSprintFilter(val);
                                    fetchTasks(selectedProjectId, val);
                                  }}
                                >
                                  <option value="all">All Sprints</option>
                                  <option value="backlog">Backlog (No Sprint)</option>
                                  {sprints.map(s => <option key={s._id} value={s._id}>{s.sprintName}</option>)}
                                </Form.Select>
                              </Col>
                              <Col xs={6} sm={4}>
                                <Form.Select size="sm" className="shadow-none" value={taskStatusFilter} onChange={e => setTaskStatusFilter(e.target.value)}>
                                  <option value="all">All Statuses</option>
                                  {TASK_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                </Form.Select>
                              </Col>
                              <Col xs={6} sm={4}>
                                <Form.Select size="sm" className="shadow-none" value={taskAssigneeFilter} onChange={e => setTaskAssigneeFilter(e.target.value)}>
                                  <option value="all">All Assignees</option>
                                  <option value="me">Assigned to Me</option>
                                  {projectMembers.map(m => (
                                    <option key={m._id} value={m._id}>{formatEmployeeOptionLabel(m)}</option>
                                  ))}
                                </Form.Select>
                              </Col>
                            </Row>

                            {tasksLoading && (
                              <div className="d-flex justify-content-center py-3">
                                <LoadingSpinner size="sm" className="pm-spinner" />
                              </div>
                            )}

                            {!tasksLoading && filteredTasks.length === 0 && (
                              <p className="text-muted small mb-0">No tasks match this view.</p>
                            )}

                            {!tasksLoading && filteredTasks.length > 0 && (
                              <div className="table-responsive">
                                <DataTable
                                  hover
                                  className="align-middle mb-0"
                                  headerRowClassName="text-muted small text-uppercase"
                                  rows={filteredTasks}
                                  columns={[
                                    {
                                      key: "task",
                                      header: "Task",
                                      render: (task) => (
                                        <>
                                          <div className="fw-bold small">{task.taskName}</div>
                                          <div className="d-flex align-items-center gap-2 mt-1">
                                            <span className="text-muted micro-text">{getSprintName(task.sprintId) || 'Backlog'}</span>
                                            {getPriorityBadge(task.priority)}
                                          </div>
                                        </>
                                      ),
                                    },
                                    {
                                      key: "assignee",
                                      header: "Assignee",
                                      cellClassName: "small",
                                      render: (task) => (
                                        task.assignedTo ? getDisplayName(task.assignedTo) : <span className="text-muted">Unassigned</span>
                                      ),
                                    },
                                    {
                                      key: "status",
                                      header: "Status",
                                      render: (task) => {
                                        const isMyTask = task.assignedTo && getId(task.assignedTo) === user?.id;
                                        const canChangeStatus = !isReadOnlyProjectViewer && (isMyTask || canManageTasks);
                                        return canChangeStatus ? (
                                          <Form.Select
                                            size="sm" className="shadow-none pm-status-select"
                                            value={task.status}
                                            onChange={e => quickStatusChange(task, e.target.value)}
                                          >
                                            {TASK_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                          </Form.Select>
                                        ) : (
                                          getStatusBadge(task.status)
                                        );
                                      },
                                    },
                                    {
                                      key: "actions",
                                      header: "Actions",
                                      render: (task) => (
                                        <div className="d-flex gap-1">
                                          {!isReadOnlyProjectViewer && (
                                            <Button size="sm" variant="secondary" className="pm-icon-btn p-1 text-primary" onClick={() => openLogTimeModal(task)} title="Log Time on Task">
                                              <FaClock size={11} />
                                            </Button>
                                          )}
                                          {canManageTasks && (
                                            <>
                                              <Button size="sm" variant="secondary" className="pm-icon-btn p-1" onClick={() => openEditTask(task)} title="Edit task">
                                                <FaEdit size={12} />
                                              </Button>
                                              <Button size="sm" variant="secondary" className="pm-icon-btn pm-danger p-1 text-danger" onClick={() => deleteTask(task)} title="Delete task">
                                                <FaTrash size={12} />
                                              </Button>
                                            </>
                                          )}
                                        </div>
                                      ),
                                    },
                                  ]}
                                />
                              </div>
                            )}
                          </Card.Body>
                        </Card>
                      </Tab.Pane>

                      {/* 3. TEAM MEMBERS TAB */}
                      <Tab.Pane eventKey="members">
                        <Card className="border-0 shadow-sm mb-3">
                          <Card.Body className="p-3">
                            <div className="d-flex justify-content-between align-items-center mb-3">
                              <h6 className="fw-bold mb-0 text-uppercase small text-muted">Team Members</h6>
                              {canAddMember && (
                                <Button
                                  size="sm" variant="outline" className="pm-outline-btn d-flex align-items-center gap-1 rounded-pill"
                                  onClick={openAddMember}
                                >
                                  <FaUserPlus size={12} /> Add Member
                                </Button>
                              )}
                            </div>

                            {projectMembers.length === 0 && (
                              <p className="text-muted small mb-0">No members assigned yet.</p>
                            )}

                            <div className="d-flex flex-wrap gap-2">
                              {projectMembers.map((member, idx) => (
                                <div key={`${member.roleKey}-${member._id || idx}`} className="pm-member-chip border rounded p-2 d-flex align-items-center gap-2 bg-light">
                                  <div className="pm-avatar pm-avatar-chip bg-primary text-white rounded-circle d-flex align-items-center justify-content-center fw-bold">
                                    {getInitials(member)}
                                  </div>
                                  <div>
                                    <div className="pm-member-name fw-bold small">{getDisplayName(member)}</div>
                                    <div className="pm-member-role pm-role-micro text-muted micro-text">{member.roleLabel}</div>
                                  </div>
                                  {canRemoveMember && (
                                    <Button
                                      size="sm" variant="ghost" className="p-0 text-muted ms-1"
                                      onClick={() => removeMember(member)}
                                      title="Remove member"
                                    >
                                      <FaTimes size={12} />
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </Card.Body>
                        </Card>
                      </Tab.Pane>

                      {/* 4. SPRINTS TAB */}
                      <Tab.Pane eventKey="sprints">
                        <Card className="border-0 shadow-sm mb-3">
                          <Card.Body className="p-3">
                            <div className="d-flex justify-content-between align-items-center mb-3">
                              <h6 className="fw-bold mb-0 text-uppercase small text-muted">Sprints</h6>
                              {canManageSprints && (
                                <Button
                                  size="sm" variant="outline" className="pm-outline-btn d-flex align-items-center gap-1 rounded-pill"
                                  onClick={openCreateSprint}
                                >
                                  <FaPlus size={12} /> New Sprint
                                </Button>
                              )}
                            </div>

                            {sprintsLoading && (
                              <div className="d-flex justify-content-center py-3">
                                <LoadingSpinner size="sm" className="pm-spinner" />
                              </div>
                            )}

                            {!sprintsLoading && sprints.length === 0 && (
                              <p className="text-muted small mb-0">No sprints yet.</p>
                            )}

                            <Row className="g-2">
                              {sprints.map(sprint => (
                                <Col xs={12} key={sprint._id}>
                                  <div className="pm-sprint-card border rounded p-3 bg-light">
                                    <div className="d-flex justify-content-between align-items-start gap-1 mb-2 flex-wrap">
                                      <p className="pm-sprint-name text-truncate fw-bold mb-0" title={sprint.sprintName}>{sprint.sprintName}</p>
                                      <div className="d-flex gap-1 flex-shrink-0 align-items-center flex-wrap">
                                        {canManageSprints && sprint.status === 'Planned' && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="rounded-pill py-0 px-2 micro-text fw-bold"
                                            onClick={() => handleUpdateSprintStatus(sprint._id, 'Active')}
                                            title="Start this sprint"
                                          >
                                            Start Sprint
                                          </Button>
                                        )}
                                        {canManageSprints && (sprint.status === 'Active' || sprint.status === 'In Progress') && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="rounded-pill py-0 px-2 micro-text fw-bold"
                                            onClick={() => handleUpdateSprintStatus(sprint._id, 'Completed')}
                                            title="Complete this sprint"
                                          >
                                            Complete Sprint
                                          </Button>
                                        )}
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="rounded-pill py-0 px-2 micro-text"
                                          onClick={() => handleSelectSprintTasks(sprint._id)}
                                          title="View tasks in this sprint"
                                        >
                                          Tasks
                                        </Button>
                                        {canManageSprints && (
                                          <>
                                            <Button size="sm" variant="secondary" className="pm-icon-btn p-1" onClick={() => openEditSprint(sprint)} title="Edit sprint">
                                              <FaEdit size={11} />
                                            </Button>
                                            <Button size="sm" variant="secondary" className="pm-icon-btn pm-danger p-1 text-danger" onClick={() => deleteSprint(sprint)} title="Delete sprint">
                                              <FaTrash size={11} />
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                    {getStatusBadge(sprint.status)}
                                    <p className="pm-sprint-dates text-muted small mt-2 mb-0">
                                      {formatDate(sprint.startDate)} — {formatDate(sprint.endDate)}
                                    </p>
                                  </div>
                                </Col>
                              ))}
                            </Row>
                          </Card.Body>
                        </Card>
                      </Tab.Pane>

                      {/* 5. DAILY REPORTS TAB (Restored Original Design) */}
                      <Tab.Pane eventKey="reports">
                        <div className="pm-chat-card shadow-sm border mb-3">
                          {/* Chat Header */}
                          <div className="pm-chat-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                            <div className="d-flex align-items-center gap-2">
                              <FaComments className="text-success" size={16} />
                              <h6 className="fw-bold mb-0 text-uppercase small text-dark">
                                DAILY REPORTS CHAT
                              </h6>
                            </div>
                            <div className="d-flex align-items-center gap-1">
                              {(isOwnerOrAdmin || isCurrentProjectPM || isDefaultPMRole) && projectMembers.length > 0 && (
                                <Form.Select
                                  size="sm"
                                  style={{ width: '130px', fontSize: '12px' }}
                                  className="py-0 px-2 shadow-none"
                                  value={selectedMemberFilter}
                                  onChange={e => setSelectedMemberFilter(e.target.value)}
                                >
                                  <option value="all">All Members</option>
                                  {projectMembers.map(m => (
                                    <option key={m._id} value={m._id}>{formatEmployeeOptionLabel(m)}</option>
                                  ))}
                                </Form.Select>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                className="d-flex align-items-center gap-1 rounded-pill px-3 py-1 micro-text fw-bold"
                                onClick={() => fetchProjectReports(selectedProjectId)}
                                title="Click to manually refresh daily reports"
                                disabled={reportsLoading}
                              >
                                <FaSyncAlt className={reportsLoading ? 'pm-spin' : ''} size={11} /> Refresh
                              </Button>
                            </div>
                          </div>

                          {/* Messages Feed */}
                          <div className="pm-chat-messages">
                            {reportsLoading && (
                              <div className="d-flex justify-content-center py-4">
                                <LoadingSpinner size="sm" className="pm-spinner" />
                              </div>
                            )}

                            {!reportsLoading && filteredReports.length === 0 && (
                              <div className="text-center text-muted py-5 small">
                                <p className="mb-1 fw-bold">No daily reports yet</p>
                                <span className="micro-text text-muted">Post your work status update using the message box below!</span>
                              </div>
                            )}

                            {!reportsLoading && filteredReports.map((report) => {
                              const submitter = report.submittedBy || report.user;
                              const senderId = getId(submitter);
                              const isSelf = senderId === user?.id;
                              const empCode = submitter?.employeeCode || (typeof submitter === 'object' ? submitter.employeeCode : '');
                              const reportId = report._id;

                              return (
                                <div key={reportId} className={`pm-chat-bubble ${isSelf ? 'pm-chat-bubble-self' : 'pm-chat-bubble-other'} mb-3 p-3 rounded border`}>
                                  <div className="d-flex justify-content-between align-items-center mb-1 gap-2 border-bottom pb-1">
                                    <span className="fw-bold micro-text text-success d-flex align-items-center gap-1">
                                      {getDisplayName(submitter)} {empCode && <span className="text-muted fw-normal">({empCode})</span>}
                                    </span>
                                    <span className="micro-text text-muted">
                                      {formatDate(report.reportDate || report.createdAt)} • Shift: {report.shift || 'FULL_DAY'}
                                    </span>
                                  </div>

                                  {report.title && report.title !== "Work Update" && (
                                    <div className="fw-bold small mb-1 text-primary">{report.title}</div>
                                  )}

                                  <div className="small text-secondary mb-2 pm-text-pre-wrap">
                                    {report.description}
                                  </div>

                                  {report.referenceLink && (
                                    <div className="mb-2 micro-text">
                                      <a href={report.referenceLink} target="_blank" rel="noreferrer" className="text-decoration-underline text-success">
                                        Reference Link
                                      </a>
                                    </div>
                                  )}

                                  {/* Comments / PM Replies Section */}
                                  <div className="mt-2 pt-2 border-top">
                                    {report.comments && report.comments.length > 0 && (
                                      <div className="mb-2">
                                        <div className="micro-text fw-bold text-muted mb-1">Comments / PM Replies:</div>
                                        {report.comments.map((c, idx) => (
                                          <div key={idx} className="bg-light rounded p-2 mb-1 micro-text border">
                                            <div className="d-flex justify-content-between align-items-center mb-1">
                                              <span className="fw-bold text-dark">
                                                {getDisplayName(c.commentedBy || c.user)} {c.commentedBy?.role?.roleName ? <span className="text-primary micro-text">({c.commentedBy.role.roleName})</span> : ''}
                                              </span>
                                              <span className="text-muted micro-text">
                                                {formatDate(c.createdAt)}
                                              </span>
                                            </div>
                                            <div className="text-secondary pm-text-pre-wrap">{c.commentText}</div>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {/* Reply Input */}
                                    {!isReadOnlyProjectViewer && (
                                      <div className="d-flex gap-1 mt-2">
                                        <Form.Control
                                          type="text"
                                          size="sm"
                                          placeholder="Write a reply/comment..."
                                          value={commentTextMap[reportId] || ''}
                                          onChange={e => setCommentTextMap({ ...commentTextMap, [reportId]: e.target.value })}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                              e.preventDefault();
                                              handleAddComment(reportId);
                                            }
                                          }}
                                          className="pm-chat-reply-input"
                                        />
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="px-2 py-0 d-flex align-items-center micro-text fw-bold"
                                          onClick={() => handleAddComment(reportId)}
                                          disabled={submittingCommentMap[reportId] || !(commentTextMap[reportId] || '').trim()}
                                        >
                                          {submittingCommentMap[reportId] ? <LoadingSpinner variant="button" size="sm" /> : 'Reply'}
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Chat Input Bar — hidden for read-only roles */}
                          {!isReadOnlyProjectViewer && (
                            <div className="pm-chat-input-bar">
                              <Form onSubmit={submitProjectDailyReport}>
                              <Form.Group className="mb-2">
                                <Form.Control
                                  type="text"
                                  size="sm"
                                  placeholder="Report Title (Optional - default: Work Update)..."
                                  value={dailyReportForm.title}
                                  onChange={e => setDailyReportForm({ ...dailyReportForm, title: e.target.value })}
                                />
                              </Form.Group>
                              <div className="d-flex gap-2">
                                <Form.Control
                                  as="textarea"
                                  rows={2}
                                  size="sm"
                                  placeholder="Type your daily work details..."
                                  value={dailyReportForm.description}
                                  onChange={e => setDailyReportForm({ ...dailyReportForm, description: e.target.value })}
                                  required
                                />
                                <Button type="submit" variant="primary" size="sm" className="pm-primary-btn d-flex align-items-center justify-content-center px-3" disabled={submittingReport}>
                                  {submittingReport ? <LoadingSpinner variant="button" size="sm" /> : <FaPaperPlane />}
                                </Button>
                              </div>
                              </Form>
                            </div>
                          )}
                        </div>
                      </Tab.Pane>

                      {/* 5. TIMESHEETS / TIME TRACKING TAB */}
                      <Tab.Pane eventKey="timetracking">
                        <Card className="border-0 shadow-sm mb-3">
                          <Card.Body className="p-3">
                            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                              <h6 className="fw-bold mb-0 text-uppercase small text-muted">Task Timesheets & Time Tracking</h6>
                              {!isReadOnlyProjectViewer && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="pm-outline-btn d-flex align-items-center gap-1 rounded-pill"
                                  onClick={() => openLogTimeModal()}
                                >
                                  <FaPlus size={12} /> Log Time
                                </Button>
                              )}
                            </div>

                            {timeLogsLoading && (
                              <div className="d-flex justify-content-center py-3">
                                <LoadingSpinner size="sm" className="pm-spinner" />
                              </div>
                            )}

                            {!timeLogsLoading && timeLogs.length === 0 && (
                              <p className="text-muted small mb-0">No time logs recorded for tasks in this project yet. Click &quot;Log Time&quot; to record hours.</p>
                            )}

                            {!timeLogsLoading && timeLogs.length > 0 && (
                              <div className="table-responsive">
                                <DataTable
                                  hover
                                  className="align-middle mb-0"
                                  headerRowClassName="text-muted small text-uppercase"
                                  rows={timeLogs}
                                  columns={[
                                    {
                                      key: "task",
                                      header: "Task",
                                      render: (log) => (
                                        <div>
                                          <div className="fw-bold small">{log.task?.taskName || log.taskId?.taskName || 'Project Task'}</div>
                                          <small className="text-muted">{log.description || 'No description'}</small>
                                        </div>
                                      ),
                                    },
                                    {
                                      key: "user",
                                      header: "Logged By",
                                      cellClassName: "small",
                                      render: (log) => (
                                        log.userId ? getDisplayName(log.userId) : (user ? getDisplayName(user) : 'Employee')
                                      ),
                                    },
                                    {
                                      key: "date",
                                      header: "Date",
                                      cellClassName: "small",
                                      render: (log) => formatDate(log.date),
                                    },
                                    {
                                      key: "time",
                                      header: "Time / Duration",
                                      cellClassName: "small",
                                      render: (log) => (
                                        <div>
                                          <Badge bg="info" className="text-dark">
                                            {log.durationMinutes ? `${Math.floor(log.durationMinutes / 60)}h ${log.durationMinutes % 60}m` : '—'}
                                          </Badge>
                                          {log.startTime && log.endTime && (
                                            <span className="ms-2 text-muted micro-text">{log.startTime} - {log.endTime}</span>
                                          )}
                                        </div>
                                      ),
                                    },
                                    {
                                      key: "actions",
                                      header: "Actions",
                                      render: (log) => (
                                        isReadOnlyProjectViewer ? <span className="text-muted micro-text">—</span> : (
                                          <Button
                                            size="sm"
                                            variant="secondary"
                                            className="pm-icon-btn p-1"
                                            onClick={() => openLogTimeModal(log.task || log.taskId, log)}
                                            title="Edit Time Log"
                                          >
                                            <FaEdit size={12} />
                                          </Button>
                                        )
                                      ),
                                    },
                                  ]}
                                />
                              </div>
                            )}
                          </Card.Body>
                        </Card>
                      </Tab.Pane>
                    </Tab.Content>
                  </Tab.Container>
                )}
              </Col>
            </Row>
          </div>
        )
      ) : (
        /* MY TASKS VIEW (GET /api/task/my-tasks) */
        <Row className="g-3">
          <Col xs={12}>
            <Card className="border-0 shadow-sm mb-3">
              <Card.Body className="p-3">
                {/* Header & Metrics */}
                <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                  <div>
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2">
                      <FaInbox className="text-primary" /> My Assigned Tasks
                    </h5>
                    <p className="text-muted small mb-0">Track and manage all tasks assigned to you across all projects.</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-pill px-3 py-1 d-flex align-items-center gap-1 micro-text fw-bold"
                    onClick={fetchMyTasks}
                    disabled={myTasksLoading}
                  >
                    <FaSyncAlt className={myTasksLoading ? 'fa-spin' : ''} size={12} /> Refresh
                  </Button>
                </div>

                {/* Metrics Row */}
                <Row className="g-2 mb-3">
                  <Col xs={6} md={3}>
                    <div className="p-2 border rounded text-center bg-light">
                      <div className="fw-bold text-dark fs-5">{myTasks.length}</div>
                      <div className="text-muted micro-text">Total Tasks</div>
                    </div>
                  </Col>
                  <Col xs={6} md={3}>
                    <div className="p-2 border rounded text-center bg-light">
                      <div className="fw-bold text-warning fs-5">
                        {myTasks.filter(t => t.status === 'In Progress').length}
                      </div>
                      <div className="text-muted micro-text">In Progress</div>
                    </div>
                  </Col>
                  <Col xs={6} md={3}>
                    <div className="p-2 border rounded text-center bg-light">
                      <div className="fw-bold text-secondary fs-5">
                        {myTasks.filter(t => t.status === 'To Do').length}
                      </div>
                      <div className="text-muted micro-text">To Do</div>
                    </div>
                  </Col>
                  <Col xs={6} md={3}>
                    <div className="p-2 border rounded text-center bg-light">
                      <div className="fw-bold text-success fs-5">
                        {myTasks.filter(t => t.status === 'Completed').length}
                      </div>
                      <div className="text-muted micro-text">Completed</div>
                    </div>
                  </Col>
                </Row>

                {/* Filter & Search Bar */}
                <Row className="g-2 mb-3 align-items-center">
                  <Col xs={12} md={6}>
                    <Form.Control
                      size="sm"
                      type="text"
                      placeholder="Search by task, project, or sprint..."
                      value={myTaskSearch}
                      onChange={e => setMyTaskSearch(e.target.value)}
                      className="shadow-none"
                    />
                  </Col>
                  <Col xs={12} md={6}>
                    <div className="d-flex gap-1 flex-wrap justify-content-md-end">
                      {['all', 'To Do', 'In Progress', 'Testing', 'Completed'].map(status => (
                        <Button
                          key={status}
                          size="sm"
                          variant={myTaskStatusFilter === status ? 'primary' : 'outline-secondary'}
                          className="rounded-pill px-2 py-0 micro-text fw-bold"
                          onClick={() => setMyTaskStatusFilter(status)}
                        >
                          {status === 'all' ? 'All' : status}
                        </Button>
                      ))}
                    </div>
                  </Col>
                </Row>

                {/* Loading Spinner */}
                {myTasksLoading && (
                  <div className="d-flex justify-content-center py-5">
                    <LoadingSpinner size="sm" className="pm-spinner" />
                  </div>
                )}

                {/* Empty State */}
                {!myTasksLoading && filteredMyTasks.length === 0 && (
                  <div className="text-center py-5 text-muted">
                    <FaInbox size={32} className="mb-2 opacity-50" />
                    <p className="small mb-0">No assigned tasks match your filter.</p>
                  </div>
                )}

                {/* Tasks Table */}
                {!myTasksLoading && filteredMyTasks.length > 0 && (
                  <div className="table-responsive">
                    <Table hover className="align-middle mb-0 small">
                      <thead>
                        <tr className="text-muted small text-uppercase">
                          <th>Task & Project</th>
                          <th>Sprint</th>
                          <th>Priority</th>
                          <th>Due Date</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMyTasks.map(task => {
                          const projName = task.projectId?.projectName || 'General Project';
                          const projId = task.projectId?._id || task.projectId;
                          const sprintName = task.sprintId?.sprintName;
                          const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'Completed';

                          return (
                            <tr key={task._id}>
                              <td>
                                <div className="fw-bold text-dark">{task.taskName}</div>
                                {task.description && (
                                  <div className="text-muted micro-text text-truncate pm-desc-truncate">
                                    {task.description}
                                  </div>
                                )}
                                <div className="mt-1">
                                  <Badge
                                    bg="light"
                                    text="dark"
                                    className="border cursor-pointer"
                                    onClick={() => {
                                      if (projId) {
                                        setSelectedProjectId(projId);
                                        setCurrentView('projects');
                                        setActiveTab('tasks');
                                      }
                                    }}
                                    title="Go to project"
                                  >
                                    <LuFolder size={12} className="me-1" aria-hidden="true" />
                                    <span>{projName}</span>
                                  </Badge>
                                </div>
                              </td>
                              <td>
                                <span className="text-muted micro-text d-inline-flex align-items-center gap-1">
                                  {sprintName ? (
                                    <>
                                      <LuActivity size={12} aria-hidden="true" />
                                      <span>{sprintName}</span>
                                    </>
                                  ) : 'Backlog'}
                                </span>
                              </td>
                              <td>{getPriorityBadge(task.priority)}</td>
                              <td>
                                <span className={isOverdue ? 'text-danger fw-bold micro-text' : 'text-muted micro-text'}>
                                  {formatDate(task.dueDate)}
                                  {isOverdue && ' (Overdue)'}
                                </span>
                              </td>
                              <td>
                                {isReadOnlyProjectViewer ? getStatusBadge(task.status) : (
                                  <Form.Select
                                    size="sm"
                                    className="shadow-none pm-status-select pm-status-select-sm py-0 px-1"
                                    value={task.status}
                                    onChange={e => quickStatusChange(task, e.target.value)}
                                  >
                                    {TASK_STATUS_OPTIONS.map(s => (
                                      <option key={s} value={s}>{s}</option>
                                    ))}
                                  </Form.Select>
                                )}
                              </td>
                              <td>
                                <div className="d-flex align-items-center gap-1">
                                  {!isReadOnlyProjectViewer && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      className="pm-icon-btn p-1 text-primary"
                                      onClick={() => openLogTimeModal(task)}
                                      title="Log Time on Task"
                                    >
                                      <FaClock size={11} />
                                    </Button>
                                  )}
                                  {task.status !== 'Completed' ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="rounded-pill py-0 px-2 micro-text fw-bold d-flex align-items-center gap-1"
                                      onClick={() => {
                                        setTaskToComplete(task);
                                        setCompletionNote('');
                                        setShowCompletionModal(true);
                                      }}
                                    >
                                      <FaCheckCircle size={10} /> Complete
                                    </Button>
                                  ) : (
                                    <Badge bg="success" className="rounded-pill micro-text">Done</Badge>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      {/* Project Modal */}
      <Modal show={showProjectModal} onHide={() => setShowProjectModal(false)} centered fullscreen="sm-down">
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="fw-bold">{editingProjectId ? 'Edit Project' : 'Create New Project'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Project Name</Form.Label>
              <Form.Control type="text" placeholder="Enter project name" className="shadow-none" value={projectForm.projectName} onChange={e => setProjectForm({ ...projectForm, projectName: e.target.value })} />
            </Form.Group>

            {isOwnerOrAdmin && !editingProjectId && (
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Assign Project Manager</Form.Label>
                <Form.Select
                  className="shadow-none"
                  value={projectForm.projectManager}
                  onChange={e => setProjectForm({ ...projectForm, projectManager: e.target.value })}
                >
                  <option value="">Select Project Manager...</option>
                  {(() => {
                    const grouped = {};
                    eligiblePMs.forEach(pm => {
                      const roleName = pm.role?.roleName || pm.roleCode || 'Other';
                      if (!grouped[roleName]) grouped[roleName] = [];
                      grouped[roleName].push(pm);
                    });
                    return Object.entries(grouped).map(([roleName, pms]) => (
                      <optgroup key={roleName} label={roleName.toUpperCase()}>
                        {pms.map(pm => (
                          <option key={pm._id} value={pm._id}>
                            {formatEmployeeOptionLabel(pm)}
                          </option>
                        ))}
                      </optgroup>
                    ));
                  })()}
                </Form.Select>
                <Form.Text className="text-muted micro-text">
                  Only Level 3 users with all 6 Project permissions are listed.
                </Form.Text>
              </Form.Group>
            )}

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Description</Form.Label>
              <Form.Control as="textarea" rows={3} placeholder="Project details..." className="shadow-none" value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} />
            </Form.Group>
            <Row>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Start Date</Form.Label>
                  <Form.Control type="date" className="shadow-none" value={projectForm.startDate} onChange={e => setProjectForm({ ...projectForm, startDate: e.target.value })} />
                </Form.Group>
              </Col>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">End Date</Form.Label>
                  <Form.Control type="date" className="shadow-none" value={projectForm.endDate} onChange={e => setProjectForm({ ...projectForm, endDate: e.target.value })} />
                </Form.Group>
              </Col>
            </Row>
            {editingProjectId && (
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Status</Form.Label>
                <Form.Select className="shadow-none" value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value })}>
                  {projectForm.status === 'Completed' && (
                    <option value="Completed">Completed</option>
                  )}
                  {PROJECT_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                </Form.Select>
                {projectForm.status !== 'Completed' && (
                  <Form.Text className="text-muted micro-text">
                    To formally close and complete this project, use the &quot;Complete Project&quot; action button.
                  </Form.Text>
                )}
              </Form.Group>
            )}
          </Form>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" onClick={() => setShowProjectModal(false)} disabled={savingProject}>Cancel</Button>
          <Button variant="primary" onClick={saveProject} disabled={savingProject} className="pm-primary-btn">
            {savingProject ? <LoadingSpinner variant="button" size="sm" /> : (editingProjectId ? 'Save Changes' : 'Save Project')}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Sprint Modal */}
      <Modal show={showSprintModal} onHide={() => setShowSprintModal(false)} centered fullscreen="sm-down">
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="fw-bold">{editingSprintId ? 'Edit Sprint' : 'Create New Sprint'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Sprint Name</Form.Label>
              <Form.Control type="text" placeholder="e.g. Sprint 1" className="shadow-none" value={sprintForm.sprintName} onChange={e => setSprintForm({ ...sprintForm, sprintName: e.target.value })} />
            </Form.Group>
            <Row>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Start Date</Form.Label>
                  <Form.Control type="date" className="shadow-none" value={sprintForm.startDate} onChange={e => setSprintForm({ ...sprintForm, startDate: e.target.value })} />
                </Form.Group>
              </Col>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">End Date</Form.Label>
                  <Form.Control type="date" className="shadow-none" value={sprintForm.endDate} onChange={e => setSprintForm({ ...sprintForm, endDate: e.target.value })} />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Status</Form.Label>
              <Form.Select className="shadow-none" value={sprintForm.status} onChange={e => setSprintForm({ ...sprintForm, status: e.target.value })}>
                {SPRINT_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </Form.Select>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" onClick={() => setShowSprintModal(false)} disabled={savingSprint}>Cancel</Button>
          <Button variant="primary" onClick={saveSprint} disabled={savingSprint} className="pm-primary-btn">
            {savingSprint ? <LoadingSpinner variant="button" size="sm" /> : (editingSprintId ? 'Save Changes' : 'Create Sprint')}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Task Modal */}
      <Modal show={showTaskModal} onHide={() => setShowTaskModal(false)} centered fullscreen="sm-down">
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="fw-bold">{editingTaskId ? 'Edit Task' : 'Assign New Task'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Task Title</Form.Label>
              <Form.Control type="text" placeholder="Task summary" className="shadow-none" value={taskForm.taskName} onChange={e => setTaskForm({ ...taskForm, taskName: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Description</Form.Label>
              <Form.Control as="textarea" rows={2} placeholder="Task details..." className="shadow-none" value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} />
            </Form.Group>
            <Row>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Priority</Form.Label>
                  <Form.Select className="shadow-none" value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>
                    {TASK_PRIORITY_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Due Date</Form.Label>
                  <Form.Control type="date" className="shadow-none" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Sprint</Form.Label>
              <Form.Select className="shadow-none" value={taskForm.sprintId} onChange={e => setTaskForm({ ...taskForm, sprintId: e.target.value })}>
                <option value="">Backlog (No Sprint)</option>
                {sprints.map(s => <option key={s._id} value={s._id}>{s.sprintName}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Assign To</Form.Label>
              <Form.Select className="shadow-none" value={taskForm.assignedTo} onChange={e => setTaskForm({ ...taskForm, assignedTo: e.target.value })}>
                <option value="">Unassigned</option>
                {(() => {
                  const grouped = {};
                  projectMembers.forEach(m => {
                    const roleLabel = (m.roleLabel || 'Member').toUpperCase();
                    if (!grouped[roleLabel]) grouped[roleLabel] = [];
                    grouped[roleLabel].push(m);
                  });
                  return Object.entries(grouped).map(([roleLabel, members]) => (
                    <optgroup key={roleLabel} label={`— ${roleLabel} (${members.length}) —`}>
                      {members.map(m => (
                        <option key={m._id} value={m._id}>
                          {formatEmployeeOptionLabel(m)}
                        </option>
                      ))}
                    </optgroup>
                  ));
                })()}
              </Form.Select>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" onClick={() => setShowTaskModal(false)} disabled={savingTask}>Cancel</Button>
          <Button variant="primary" onClick={saveTask} disabled={savingTask} className="pm-primary-btn">
            {savingTask ? <LoadingSpinner variant="button" size="sm" /> : (editingTaskId ? 'Save Changes' : 'Create Task')}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Task Completion Modal */}
      <Modal show={showCompletionModal} onHide={() => setShowCompletionModal(false)} centered>
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="fw-bold text-success d-flex align-items-center gap-2">
            <FaCheckCircle /> Mark Task as Completed
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="small text-muted mb-3">
            You are completing <strong>"{taskToComplete?.taskName}"</strong>. Please enter an optional completion note below.
          </p>
          <Form.Group>
            <Form.Label className="small fw-bold">Completion Note / Remarks (Optional)</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              placeholder="Summary of work delivered, PR links, test status, etc."
              value={completionNote}
              onChange={e => setCompletionNote(e.target.value)}
              className="shadow-none"
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" onClick={() => setShowCompletionModal(false)} disabled={savingCompletion}>Cancel</Button>
          <Button variant="primary" onClick={submitTaskCompletion} disabled={savingCompletion} className="rounded-pill px-4">
            {savingCompletion ? <LoadingSpinner variant="button" size="sm" /> : 'Mark Completed'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Add Member Modal */}
      <Modal show={showMemberModal} onHide={() => setShowMemberModal(false)} centered fullscreen="sm-down">
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="fw-bold">Assign Team Member</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            {companyUsersLoading ? (
              <div className="d-flex align-items-center gap-2 text-muted small py-3">
                <LoadingSpinner variant="inline" size="sm" /> Loading company users...
              </div>
            ) : (
              <>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Filter by Role</Form.Label>
                  <Form.Select
                    className="shadow-none"
                    value={memberRoleFilter}
                    onChange={e => {
                      setMemberRoleFilter(e.target.value);
                      setMemberForm({ ...memberForm, newMemberId: '' });
                    }}
                  >
                    <option value="all">All Roles ({availableUsers.length} available users)</option>
                    {availableRoles.map(role => {
                    const count = availableUsers.filter((user) =>
                      matchesEmployeeSearchAndRole(user, '', role.value)
                    ).length;
                      return (
                      <option key={role.value} value={role.value}>
                        {role.label} ({count} users)
                        </option>
                      );
                    })}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-2">
                  <Form.Label className="small fw-bold">Search Employees</Form.Label>
                  <Form.Control
                    type="search"
                    className="shadow-none"
                    placeholder="Search name, code, role, or designation..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                </Form.Group>

                <Form.Group className="mb-2">
                  <Form.Label className="small fw-bold">Select Team Member</Form.Label>
                  <Form.Select
                    className="shadow-none"
                    value={memberForm.newMemberId}
                    onChange={e => setMemberForm({ ...memberForm, newMemberId: e.target.value })}
                  >
                    <option value="">Select a user...</option>
                    {(() => {
                      const grouped = {};
                      filteredAvailableUsers.forEach(u => {
                        const roleTitle = (u.role?.roleName || u.roleCode || 'Other').toUpperCase();
                        if (!grouped[roleTitle]) grouped[roleTitle] = [];
                        grouped[roleTitle].push(u);
                      });

                      return Object.entries(grouped).map(([roleTitle, users]) => (
                        <optgroup key={roleTitle} label={`— ${roleTitle} (${users.length}) —`}>
                          {users.map(u => (
                            <option key={u._id} value={u._id}>
                              {formatEmployeeOptionLabel(u)}
                            </option>
                          ))}
                        </optgroup>
                      ));
                    })()}
                  </Form.Select>
                </Form.Group>
              </>
            )}
          </Form>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" onClick={() => setShowMemberModal(false)} disabled={savingMember}>Cancel</Button>
          <Button variant="primary" onClick={addMember} disabled={savingMember || companyUsersLoading || !memberForm.newMemberId} className="pm-primary-btn">
            {savingMember ? <LoadingSpinner variant="button" size="sm" /> : 'Add Member'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Project Completion Gate Modal */}
      <Modal show={showProjectCompletionModal} onHide={() => !completingProject && setShowProjectCompletionModal(false)} centered>
        <Modal.Header closeButton={!completingProject} className="border-0 pb-0">
          <Modal.Title className="fw-bold d-flex align-items-center gap-2">
            <FaCheckCircle className="text-success" /> Complete Project Gate
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {completionStatusLoading ? (
            <div className="text-center py-4">
              <LoadingSpinner size="sm" className="pm-spinner mb-2" />
              <p className="text-muted small mb-0">Verifying pending tasks and deliverables...</p>
            </div>
          ) : completionStatus ? (
            <>
              <div className="mb-3">
                <h6 className="fw-bold mb-1">{projectDetails?.projectName}</h6>
                <div className="text-muted small">
                  Total Tasks: <strong>{completionStatus.totalTasks}</strong> | Completed: <strong className="text-success">{completionStatus.completedTasks}</strong> | Pending: <strong className={completionStatus.pendingTasks > 0 ? 'text-danger' : 'text-muted'}>{completionStatus.pendingTasks}</strong>
                </div>
              </div>

              {!completionStatus.canClose ? (
                <FeedbackAlert variant="warning" className="d-flex flex-column gap-2 mb-0" message={<><div className="d-flex align-items-center gap-2 fw-bold">
                  <FaExclamationTriangle /> Cannot Complete Project
                </div>
                  <div className="small">
                    <strong>{completionStatus.pendingTasks}</strong> task(s) are still pending or in-progress.
                  </div>
                  {completionStatus.blockers && completionStatus.blockers.length > 0 && (
                    <ul className="small mb-0 ps-3">
                      {completionStatus.blockers.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                  <div className="micro-text text-muted mt-1">
                    All project tasks must be marked as &quot;Completed&quot; before this project can be officially closed.
                  </div></>} />
              ) : (
                <>
                  <FeedbackAlert variant="primary" className="d-flex align-items-center gap-2 mb-3" message={<><FaCheckCircle /><span className="small">All deliverables and tasks are completed! You can now formally complete this project.</span></>} />

                  <Form.Group className="mb-2">
                    <Form.Label className="small fw-bold">Completion Notes / Sign-off Summary</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      placeholder="Enter final completion notes, client sign-off remarks, or retrospective summary..."
                      value={projectCompletionNotes}
                      onChange={e => setProjectCompletionNotes(e.target.value)}
                      disabled={completingProject}
                      className="shadow-none"
                    />
                  </Form.Group>
                </>
              )}
            </>
          ) : null}
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" onClick={() => setShowProjectCompletionModal(false)} disabled={completingProject}>
            {completionStatus?.canClose ? 'Cancel' : 'Close'}
          </Button>
          {completionStatus && !completionStatus.canClose && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setShowProjectCompletionModal(false);
                setActiveTab('tasks');
                setTaskStatusFilter('In Progress');
              }}
            >
              View Pending Tasks
            </Button>
          )}
          {completionStatus && completionStatus.canClose && (
            <Button
              variant="primary"
              onClick={handleConfirmCompleteProject}
              disabled={completingProject}
              className="d-flex align-items-center gap-2"
            >
              {completingProject ? <LoadingSpinner variant="button" size="sm" /> : <FaCheckCircle />} Confirm & Complete Project
            </Button>
          )}
        </Modal.Footer>
      </Modal>

      {/* Time Log Modal */}
      <Modal show={showTimeLogModal} onHide={() => setShowTimeLogModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editingTimeLogId ? 'Edit Time Log' : 'Log Time on Task'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSaveTimeLog}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Task <span className="text-danger">*</span></Form.Label>
              <Form.Select
                required
                value={timeLogForm.taskId}
                onChange={(e) => setTimeLogForm({ ...timeLogForm, taskId: e.target.value })}
              >
                <option value="">Select a task...</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>{t.taskName}</option>
                ))}
                {myTasks.filter(mt => !tasks.some(t => t._id === mt._id)).map((mt) => (
                  <option key={mt._id} value={mt._id}>{mt.taskName} ({mt.projectId?.projectName || 'Project'})</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Date <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    type="date"
                    required
                    value={timeLogForm.date}
                    onChange={(e) => setTimeLogForm({ ...timeLogForm, date: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Duration (Minutes)</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    value={timeLogForm.durationMinutes}
                    onChange={(e) => setTimeLogForm({ ...timeLogForm, durationMinutes: Number(e.target.value) })}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Start Time</Form.Label>
                  <Form.Control
                    type="time"
                    value={timeLogForm.startTime}
                    onChange={(e) => setTimeLogForm({ ...timeLogForm, startTime: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>End Time</Form.Label>
                  <Form.Control
                    type="time"
                    value={timeLogForm.endTime}
                    onChange={(e) => setTimeLogForm({ ...timeLogForm, endTime: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Work Description <span className="text-danger">*</span></Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                required
                placeholder="What did you work on during this time?"
                value={timeLogForm.description}
                onChange={(e) => setTimeLogForm({ ...timeLogForm, description: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline" onClick={() => setShowTimeLogModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submittingTimeLog}>
              {submittingTimeLog ? 'Saving...' : (editingTimeLogId ? 'Update Log' : 'Save Time Log')}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Import Data Modal */}
      <Modal
        show={showImportModal}
        onHide={() => setShowImportModal(false)}
        centered
        backdrop="static"
        dialogClassName="pm-detail-modal"
      >
        <Modal.Header closeButton className="border-bottom">
          <Modal.Title className="fw-bold d-flex align-items-center gap-2">
            <FaFileImport className="text-success" /> Import Projects Data
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small mb-2">
            Paste project records in <strong>JSON</strong> or <strong>CSV</strong> format to import them into your dashboard workspace.
          </p>
          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Data Payload (JSON Array or CSV)</Form.Label>
            <Form.Control
              as="textarea"
              rows={8}
              placeholder={'[\n  {\n    "projectName": "Payments API v2",\n    "status": "In Progress",\n    "priority": "High",\n    "startDate": "2026-10-01",\n    "endDate": "2026-10-20"\n  }\n]'}
              value={importDataText}
              onChange={(e) => setImportDataText(e.target.value)}
              style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" onClick={() => setShowImportModal(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="d-flex align-items-center gap-2"
            onClick={handleImportData}
            disabled={importingData || !importDataText.trim()}
          >
            {importingData ? <LoadingSpinner size="sm" /> : <FaUpload />}
            {importingData ? 'Importing...' : 'Import Data'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Category Projects List Modal */}
      <Modal
        show={showCategoryModal.show}
        onHide={() => {
          setShowCategoryModal({ show: false, title: '', filter: 'all' });
          setCategoryModalSearch('');
        }}
        size="lg"
        centered
        dialogClassName="pm-category-modal"
      >
        <Modal.Header className="border-bottom">
          <Modal.Title className="fw-bold fs-5 d-flex align-items-center gap-2">
            <span>{showCategoryModal.title}</span>
            <span
              className="pm-modal-category-badge"
              aria-label={`${categoryModalProjects.length} projects`}
            >
              {categoryModalProjects.length}
            </span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-3">
          <div className="d-flex justify-content-between align-items-center mb-3 gap-3 flex-wrap">
            <InputGroup size="sm" style={{ maxWidth: '320px', flex: '1 1 240px', marginRight: '16px' }}>
              <InputGroup.Text className="bg-white border-end-0">
                <FaSearch size={12} className="text-muted" />
              </InputGroup.Text>
              <Form.Control
                placeholder="Search projects in this list..."
                value={categoryModalSearch}
                onChange={(e) => setCategoryModalSearch(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
            {canCreateProject && (
              <Button
                size="sm"
                className="pm-btn-dark-pill flex-shrink-0"
                onClick={() => {
                  setShowCategoryModal({ show: false, title: '', filter: 'all' });
                  openCreateProject();
                }}
              >
                <FaPlus size={10} /> Create New Project
              </Button>
            )}
          </div>

          {categoryModalProjects.length > 0 ? (
            <div className="d-flex flex-column gap-2" style={{ maxHeight: '420px', overflowY: 'auto' }}>
              {categoryModalProjects.map((proj) => (
                <div
                  key={proj._id}
                  className="p-3 bg-white rounded-3 border d-flex justify-content-between align-items-center gap-3"
                  style={{ cursor: 'pointer', transition: 'all 0.18s ease' }}
                  onClick={() => {
                    setShowCategoryModal({ show: false, title: '', filter: 'all' });
                    selectProject(proj);
                  }}
                >
                  <div className="min-w-0 flex-grow-1">
                    <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                      <h6 className="fw-bold mb-0" style={{ color: 'var(--color-text, var(--ink-primary, #0F172A))' }}>
                        {proj.projectName}
                      </h6>
                      {getStatusBadge(proj.status)}
                    </div>
                    {proj.description && (
                      <p className="text-muted small mb-1 text-truncate" style={{ maxWidth: '480px' }}>
                        {proj.description}
                      </p>
                    )}
                    <div className="d-flex align-items-center gap-3 small text-muted flex-wrap">
                      {proj.projectManager && (
                        <span>
                          <strong>PM:</strong> {getDisplayName(proj.projectManager)}
                        </span>
                      )}
                      {proj.endDate && (
                        <span>
                          <strong>Due:</strong> {formatDate(proj.endDate)}
                        </span>
                      )}
                      {Array.isArray(proj.teamMembers) && proj.teamMembers.length > 0 && (
                        <span>
                          <strong>Team:</strong> {proj.teamMembers.length} members
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-pill px-3 py-1 fw-bold flex-shrink-0"
                    style={{
                      borderColor: 'var(--color-primary)',
                      color: 'var(--color-primary-dark)',
                    }}
                  >
                    <span className="d-inline-flex align-items-center gap-1">
                      <span>Open Workspace</span>
                      <LuArrowRight size={13} aria-hidden="true" />
                    </span>
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-5 text-muted">
              {categoryModalSearch ? (
                <>
                  <p className="mb-2 fw-medium text-dark">No projects match "{categoryModalSearch}"</p>
                  <p className="small text-muted mb-3">Try adjusting your search terms or clear the filter to see all records.</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-3"
                    onClick={() => setCategoryModalSearch('')}
                  >
                    Clear Search Filter
                  </Button>
                </>
              ) : showCategoryModal.filter === 'ended' ? (
                <>
                  <p className="mb-2 fw-medium text-dark">No ended projects found</p>
                  <p className="small text-muted mb-3">Completed and archived projects will appear here once finalized.</p>
                  <div className="d-flex justify-content-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-3 pm-category-modal-secondary"
                      onClick={() => setShowCategoryModal({ show: true, title: 'Running / In Progress Projects', filter: 'running' })}
                    >
                      View Active Projects
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mb-2 fw-medium text-dark">No projects found in this category.</p>
                  {canCreateProject && (
                    <Button
                      size="sm"
                      className="pm-btn-dark-pill mt-2"
                      onClick={() => {
                        setShowCategoryModal({ show: false, title: '', filter: 'all' });
                        openCreateProject();
                      }}
                    >
                      <FaPlus size={10} /> Create New Project
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </Modal.Body>
      </Modal>

      {/* Accessible Confirmation Modal replacing window.confirm */}
      <ConfirmModal
        show={confirmModalState.show}
        title={confirmModalState.title}
        message={confirmModalState.message}
        confirmLabel={confirmModalState.confirmLabel}
        confirmVariant={confirmModalState.confirmVariant}
        loading={confirmModalState.loading}
        onConfirm={confirmModalState.onConfirm}
        onCancel={() => setConfirmModalState((prev) => ({ ...prev, show: false, loading: false }))}
      />
    </PageShell>
  );
}

// Helper functions
function getId(value) {
  if (!value) return '';
  return typeof value === 'object' ? value._id : value;
}

function getDisplayName(user) {
  if (!user) return 'Unknown';
  return `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown';
}

function getInitials(user) {
  if (!user) return '?';
  const f = (user.firstName || '').charAt(0);
  const l = (user.lastName || '').charAt(0);
  return (f + l).toUpperCase() || '?';
}

function formatDate(date) {
  if (!date) return '—';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function toDateInput(date) {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default ProjectManagement;
