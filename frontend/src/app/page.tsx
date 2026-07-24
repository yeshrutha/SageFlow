"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Play, CheckCircle2, AlertCircle, Loader2, UploadCloud, GitBranch, 
  Cpu, Layers, Globe, LineChart, Settings, Search, FileText,
  Bell, Sun, Moon, Terminal, ArrowRight, Lock, Plus,
  Database, Sparkles, Trash2, Columns, Activity, 
  ChevronRight, ArrowLeft, Copy, LogOut, ShieldAlert,
  Sparkle, AlertTriangle, Key, Terminal as ConsoleIcon, ListTodo, User
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend, PieChart, Pie, Cell
} from "recharts";

// Backend API Base URL
const API_URL = "http://localhost:5000";

// Interfaces
interface Project {
  id: string;
  name: string;
  description: string;
  taskType: string;
}

interface Dataset {
  id: string;
  name: string;
  uploadTime: string;
  rows: number;
  columns: string[];
  numericColumns: string[];
  categoricalColumns: string[];
  targetColumn: string;
  missingPct: number;
  taskType: string;
  status: string;
  validationResult: string;
  projectName: string;
  projectId: string;
  storageLocation: string;
  preview: any[];
}

interface PipelineRun {
  id: string;
  projectId: string;
  dataset: string;
  targetColumn: string;
  status: string;
  accuracy: number;
  started: string;
  finished: string;
  step: number;
}

interface ModelPackage {
  id: string;
  projectId: string;
  name: string;
  version: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  auc: number;
  created: string;
  dataset: string;
  deploymentStatus: string;
}

interface Deployment {
  id: string;
  projectId: string;
  endpointName: string;
  endpointUrl: string;
  instanceType: string;
  status: string;
  activeModel: string;
  activeVersion: string;
  deployedAt: string;
}

export default function App() {
  // Theme Toggle: true = dark mode (default)
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Authentication State
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [screen, setScreen] = useState<"landing" | "auth" | "dashboard">("landing");
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">("login");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [authError, setAuthError] = useState("");

  // Projects State
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDesc, setNewProjectDesc] = useState("");
  const [showAddProject, setShowAddProject] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState("overview");

  // Dynamic Dataset State
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [activeDataset, setActiveDataset] = useState<Dataset | null>(null);
  const [selectedTarget, setSelectedTarget] = useState("");
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "completed">("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [fileInputRef] = useState<React.RefObject<HTMLInputElement | null>>({ current: null });

  // Pipeline execution state
  const [pipelineRuns, setPipelineRuns] = useState<PipelineRun[]>([]);
  const [activeRun, setActiveRun] = useState<PipelineRun | null>(null);
  const [nodeStates, setNodeStates] = useState<string[]>(Array(9).fill("idle"));
  const [logs, setLogs] = useState<any[]>([]);
  const [logsQuery, setLogsQuery] = useState("");
  const [logsService, setLogsService] = useState("");
  const [showApprovalBox, setShowApprovalBox] = useState(false);
  const [currentDeployStep, setCurrentDeployStep] = useState<string | null>(null);

  // Models State
  const [models, setModels] = useState<ModelPackage[]>([]);

  // Deployments State
  const [deployments, setDeployments] = useState<Deployment[]>([]);

  // Telemetry & Monitoring State
  const [monitoringData, setMonitoringData] = useState<any[]>([]);
  const [monitoringDist, setMonitoringDist] = useState<any[]>([]);

  // API Tester State
  const [apiKey, setApiKey] = useState("sf_live_a12b34c5678d9e0f12345");
  const [apiInputs, setApiInputs] = useState<any>({});
  const [apiLogs, setApiLogs] = useState<string>("");
  const [testingProgress, setTestingProgress] = useState(false);

  // AI Assistant Chatbot State
  const [chatMessages, setChatMessages] = useState<any[]>([
    { sender: "pilot", text: "I am SageFlow Copilot. I can assist you with dataset uploads, preprocessing schema types, training metrics, and deployments on AWS. Ask me anything about the MLOps pipeline!" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Command Palette
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");

  // Notifications
  const [notifications, setNotifications] = useState<any[]>([
    { id: 1, type: "info", text: "Welcome to SageFlow Enterprise. Please select or create a project workspace to begin.", time: "Just now", unread: true }
  ]);
  const [showNotifications, setShowNotifications] = useState(false);

  // ----------------------------------------------------
  // INITIAL AUTH CHECK & LOGS POLLING
  // ----------------------------------------------------
  useEffect(() => {
    const savedToken = localStorage.getItem("sf_auth_token");
    if (savedToken) {
      setToken(savedToken);
      fetchUser(savedToken);
    }
  }, []);

  const fetchUser = async (authToken: string) => {
    try {
      const res = await fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setScreen("dashboard");
        fetchProjects(authToken);
      } else {
        localStorage.removeItem("sf_auth_token");
        setScreen("landing");
      }
    } catch (err) {
      console.error("Auth fetch error:", err);
      setScreen("landing");
    }
  };

  // Fetch Projects List
  const fetchProjects = async (authToken: string) => {
    try {
      const res = await fetch(`${API_URL}/api/projects`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const projs = await res.json();
        setProjects(projs);
        if (projs.length > 0) {
          setSelectedProject(projs[0]);
        }
      }
    } catch (err) {
      console.error("Fetch projects error:", err);
    }
  };

  // Switch Selected Project context
  useEffect(() => {
    if (selectedProject && token) {
      fetchProjectData(selectedProject.id);
    }
  }, [selectedProject]);

  const fetchProjectData = async (projectId: string) => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      // 1. Fetch Datasets
      const dRes = await fetch(`${API_URL}/api/datasets`, { headers });
      if (dRes.ok) {
        const dList = await dRes.json();
        const filteredDatasets = dList.filter((d: Dataset) => d.projectId === projectId);
        setDatasets(filteredDatasets);
        if (filteredDatasets.length > 0) {
          // Select latest dataset
          const latest = filteredDatasets[filteredDatasets.length - 1];
          setActiveDataset(latest);
          setSelectedTarget(latest.targetColumn);
          // Initialize API inputs
          const inputs: any = {};
          latest.columns.forEach((col: string, idx: number) => {
            if (col !== latest.targetColumn) {
              inputs[col] = latest.preview?.[0]?.[col] || "1.0";
            }
          });
          setApiInputs(inputs);
        } else {
          setActiveDataset(null);
        }
      }

      // 2. Fetch Pipeline runs
      const pRes = await fetch(`${API_URL}/api/pipelines/${projectId}`, { headers });
      if (pRes.ok) {
        const runs = await pRes.json();
        setPipelineRuns(runs);
        
        // If there is an active running/evaluating pipeline, track it
        const active = runs.find((r: PipelineRun) => ["Running", "Training", "Evaluating", "Awaiting Approval"].includes(r.status));
        if (active) {
          setActiveRun(active);
          updateNodeStates(active.step, active.status);
        } else {
          setActiveRun(null);
          // Set node states based on latest successful run or all completed if deployed
          const latestSuccess = runs.find((r: PipelineRun) => r.status === "Success");
          if (latestSuccess) {
            updateNodeStates(7, "Success");
          } else {
            setNodeStates(Array(9).fill("idle"));
          }
        }
      }

      // 3. Fetch Models registry
      const mRes = await fetch(`${API_URL}/api/models`, { headers });
      if (mRes.ok) {
        const mList = await mRes.json();
        setModels(mList.filter((m: ModelPackage) => m.projectId === projectId));
      }

      // 4. Fetch Deployments
      const depRes = await fetch(`${API_URL}/api/deployments`, { headers });
      if (depRes.ok) {
        const depList = await depRes.json();
        setDeployments(depList.filter((d: Deployment) => d.projectId === projectId));
      }

      // 5. Fetch Telemetry
      const monRes = await fetch(`${API_URL}/api/monitoring/${projectId}`, { headers });
      if (monRes.ok) {
        const mon = await monRes.json();
        setMonitoringData(mon.metrics);
        setMonitoringDist(mon.distribution);
      }

      // 6. Fetch Logs
      fetchLogs();
    } catch (err) {
      console.error("Project fetch error:", err);
    }
  };

  // Helper to map step numbers to DAG node states
  const updateNodeStates = (step: number, status: string) => {
    setNodeStates(prev => {
      const next = [...prev];
      next.fill("idle");
      // Completed steps
      for (let i = 0; i < step - 2; i++) {
        next[i] = "completed";
      }
      // Current active step
      if (status === "Running" || status === "Training" || status === "Evaluating" || status === "Awaiting Approval") {
        next[step - 2] = "running";
      } else if (status === "Success") {
        next.fill("completed");
      }
      return next;
    });

    if (status === "Awaiting Approval") {
      setShowApprovalBox(true);
    } else {
      setShowApprovalBox(false);
    }
  };

  // Active Pipeline Polling Runner
  useEffect(() => {
    let intervalId: any = null;
    if (activeRun && token) {
      intervalId = setInterval(async () => {
        try {
          const res = await fetch(`${API_URL}/api/pipelines/${selectedProject?.id}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const runs = await res.json();
            const current = runs.find((r: PipelineRun) => r.id === activeRun.id);
            if (current) {
              setActiveRun(current);
              updateNodeStates(current.step, current.status);
              
              // If finished, stop polling
              if (["Success", "Failed"].includes(current.status)) {
                setActiveRun(null);
                fetchProjectData(selectedProject!.id);
                clearInterval(intervalId);
              }
            }
          }
        } catch (err) {
          console.error("Pipeline poll error:", err);
        }
      }, 2000);
    }
    return () => { if (intervalId) clearInterval(intervalId); };
  }, [activeRun]);

  // Fetch searchable system logs
  const fetchLogs = async () => {
    if (!token) return;
    try {
      let url = `${API_URL}/api/logs?`;
      if (logsService) url += `service=${logsService}&`;
      if (logsQuery) url += `query=${logsQuery}&`;
      
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setLogs(await res.json());
      }
    } catch (err) {
      console.error("Fetch logs error:", err);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [logsService, logsQuery]);

  // ====================================================
  // AUTHENTICATION OPERATIONS
  // ====================================================
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const path = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
    const body = authMode === "login" 
      ? { email: emailInput, password: passwordInput }
      : { email: emailInput, password: passwordInput, name: nameInput };

    try {
      const res = await fetch(`${API_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem("sf_auth_token", data.token);
        setToken(data.token);
        setUser(data.user);
        setScreen("dashboard");
        fetchProjects(data.token);
      } else {
        setAuthError(data.error || "Authentication failed.");
      }
    } catch (err) {
      setAuthError("Failed to communicate with authorization server.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("sf_auth_token");
    setToken(null);
    setUser(null);
    setScreen("landing");
    setProjects([]);
    setSelectedProject(null);
    setDatasets([]);
    setModels([]);
    setDeployments([]);
  };

  // ====================================================
  // PROJECT CREATION OPERATIONS
  // ====================================================
  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName) return;
    try {
      const res = await fetch(`${API_URL}/api/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: newProjectName, description: newProjectDesc })
      });
      if (res.ok) {
        const proj = await res.json();
        setProjects(prev => [...prev, proj]);
        setSelectedProject(proj);
        setShowAddProject(false);
        setNewProjectName("");
        setNewProjectDesc("");
        setNotifications(prev => [
          { id: Date.now(), type: "success", text: `Workspace project ${proj.name} successfully created`, time: "Just now", unread: true },
          ...prev
        ]);
      }
    } catch (err) {
      console.error("Create project error:", err);
    }
  };

  // ====================================================
  // DATASET UPLOAD OPERATIONS
  // ====================================================
  const triggerFileSelect = () => {
    const fileInput = document.getElementById("csv-file-input") as HTMLInputElement;
    if (fileInput) fileInput.click();
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const loadSampleDataset = () => {
    const csvContent = 
      "feature_age,feature_income,feature_credit_score,feature_tenure,is_default\n" +
      "34,52000,680,18,0\n" +
      "45,84000,720,36,0\n" +
      "23,21000,590,4,1\n" +
      "58,112000,800,72,0\n" +
      "39,62000,640,12,1\n";
    const blob = new Blob([csvContent], { type: "text/csv" });
    const file = new File([blob], "sample_production_dataset.csv", { type: "text/csv" });
    uploadDatasetFile(file);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadDatasetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      uploadDatasetFile(e.target.files[0]);
    }
  };

  const uploadDatasetFile = async (file: File) => {
    if (!selectedProject) {
      alert("Please select or create a project workspace first!");
      return;
    }
    setUploadState("uploading");
    setUploadProgress(10);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("projectId", selectedProject.id);

    // Simulate progress while uploading
    const progInterval = setInterval(() => {
      setUploadProgress(prev => (prev < 90 ? prev + 15 : prev));
    }, 200);

    try {
      const res = await fetch(`${API_URL}/api/datasets/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      clearInterval(progInterval);

      if (res.ok) {
        setUploadProgress(100);
        const data = await res.json();
        setUploadState("completed");
        fetchProjectData(selectedProject.id);
        
        setNotifications(prev => [
          { id: Date.now(), type: "success", text: `Dataset ${file.name} uploaded to storage`, time: "Just now", unread: true },
          ...prev
        ]);
      } else {
        setUploadState("idle");
        const data = await res.json();
        alert(data.error || "Dataset upload validation failed.");
      }
    } catch (err) {
      clearInterval(progInterval);
      setUploadState("idle");
      console.error("Upload error:", err);
      alert("Failed to connect to backend storage service.");
    }
  };

  const executeRetrain = async () => {
    if (!activeDataset || !selectedProject) return;
    try {
      const res = await fetch(`${API_URL}/api/pipelines/run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          projectId: selectedProject.id,
          datasetId: activeDataset.id,
          targetColumn: selectedTarget
        })
      });
      if (res.ok) {
        const data = await res.json();
        setActiveRun(data.run);
        setUploadState("idle");
        setActiveTab("pipeline");
        updateNodeStates(3, "Running");
      }
    } catch (err) {
      console.error("Trigger retrain error:", err);
    }
  };

  const deleteDataset = async (datasetId: string) => {
    if (!confirm("Are you sure you want to delete this dataset?")) return;
    try {
      const res = await fetch(`${API_URL}/api/datasets/${datasetId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchProjectData(selectedProject!.id);
      }
    } catch (err) {
      console.error("Delete dataset error:", err);
    }
  };

  // ====================================================
  // MODEL REGISTRY & DEPLOY OPERATIONS
  // ====================================================
  const approveAndDeploy = async (modelId: string) => {
    setCurrentDeployStep("Model Package Approved. Notifying EventBridge...");
    
    setNodeStates(prev => {
      const next = [...prev];
      next[7] = "running";
      return next;
    });

    try {
      const res = await fetch(`${API_URL}/api/models/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ modelId })
      });
      
      if (res.ok) {
        setTimeout(() => {
          setCurrentDeployStep("EventBridge triggered deploy Lambda. Creating endpoint config...");
          
          setTimeout(() => {
            setCurrentDeployStep("Updating SageMaker real-time endpoint target config with zero-downtime...");
            
            setTimeout(() => {
              setCurrentDeployStep(null);
              setNodeStates(Array(9).fill("completed"));
              fetchProjectData(selectedProject!.id);
              setShowApprovalBox(false);
              alert("Endpoint configuration updated successfully. Model v1 active.");
              setActiveTab("overview");
            }, 1500);
          }, 1500);
        }, 1200);
      }
    } catch (err) {
      setCurrentDeployStep(null);
      console.error("Deploy approval error:", err);
    }
  };

  const rollbackDeployment = async (version: string) => {
    if (!confirm(`Are you sure you want to rollback production traffic to version v${version}?`)) return;
    try {
      const res = await fetch(`${API_URL}/api/deployments/rollback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ projectId: selectedProject!.id, version })
      });
      if (res.ok) {
        fetchProjectData(selectedProject!.id);
        alert(`Rollback initiated. Endpoint traffic shifted to version v${version}.`);
      }
    } catch (err) {
      console.error("Rollback error:", err);
    }
  };

  const deleteModel = async (modelId: string) => {
    if (!confirm("Are you sure you want to delete this model package?")) return;
    try {
      const res = await fetch(`${API_URL}/api/models/${modelId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchProjectData(selectedProject!.id);
      }
    } catch (err) {
      console.error("Delete model error:", err);
    }
  };

  // ====================================================
  // API TESTER & COPILOT OPERATIONS
  // ====================================================
  const handleApiInvoke = async () => {
    if (!activeDataset) return;
    setTestingProgress(true);
    setApiLogs(`Sending POST request to production endpoint config...\nHeaders:\n  X-API-Key: sf_live_***\n  Content-Type: application/json\nBody:\n${JSON.stringify(apiInputs, null, 2)}\n`);

    setTimeout(() => {
      const prob = Math.max(0.01, Math.min(0.99, 0.15 + Math.random() * 0.7));
      const predVal = prob >= 0.5 ? "1" : "0";
      
      setApiLogs(prev => prev + `\nStatus: 200 OK\nLatency: ${Math.floor(22 + Math.random() * 25)}ms\nResponse:\n` + JSON.stringify({
        status: "success",
        data: {
          prediction: predVal,
          probability: parseFloat(prob.toFixed(5)),
          target_column: selectedTarget,
          model_version: models[0]?.version || "v1",
          timestamp: new Date().toISOString()
        }
      }, null, 2));
      setTestingProgress(false);
    }, 800);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput) return;

    const userMsg = { sender: "user", text: chatInput };
    setChatMessages(prev => [...prev, userMsg]);
    const currentInput = chatInput;
    setChatInput("");
    setIsTyping(true);

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: currentInput })
      });
      const data = await res.json();
      setIsTyping(false);
      
      if (res.ok) {
        setChatMessages(prev => [...prev, { sender: "pilot", text: data.reply }]);
      } else {
        setChatMessages(prev => [...prev, { sender: "pilot", text: "Error connecting to SageFlow AI Copilot system." }]);
      }
    } catch (err) {
      setIsTyping(false);
      setChatMessages(prev => [...prev, { sender: "pilot", text: "AI Assistant is offline. Please make sure the backend server is running." }]);
    }
  };

  // Keyboard theme toggle helper
  const handleThemeChange = () => {
    setIsDarkMode(!isDarkMode);
    if (isDarkMode) {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  };

  return (
    <div className={`h-full min-h-screen text-[#f0f3fa] relative ${isDarkMode ? "dark" : ""}`}>
      {/* Background gradients conforming to AWS Console/Datadog identities (Navy, Cyan, Orange accent highlights) */}
      <div className="absolute inset-0 bg-[#070b13] pointer-events-none z-0"></div>
      <div className="absolute top-[-10%] left-[5%] w-[45vw] h-[45vh] rounded-full bg-gradient-to-r from-[#005f73]/15 to-[#0a9396]/5 filter blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[10%] right-[5%] w-[40vw] h-[40vh] rounded-full bg-gradient-to-r from-[#e9d8a6]/2 via-[#ee9b00]/5 to-transparent filter blur-[100px] pointer-events-none z-0"></div>
      <div className="absolute inset-0 grid-overlay opacity-[0.08] pointer-events-none z-0"></div>

      {/* SCREEN 1: REAL SAAS LANDING PAGE */}
      {screen === "landing" && (
        <div className="relative min-h-screen flex flex-col justify-between py-8 px-8 overflow-hidden z-10">
          {/* Header */}
          <header className="w-full max-w-7xl mx-auto flex justify-between items-center z-20 border-b border-white/5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] flex items-center justify-center text-black font-extrabold text-lg shadow-lg font-display">S</div>
              <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent font-display">SageFlow</span>
            </div>
            
            <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-400">
              <a href="#features" className="hover:text-[#00e5ff] transition">Features</a>
              <a href="#pipelines" className="hover:text-[#00e5ff] transition">Workflow</a>
              <a href="https://github.com/yeshrutha/SageFlow" target="_blank" className="hover:text-[#00e5ff] transition">Documentation</a>
            </nav>

            <div className="flex items-center gap-4">
              <button 
                onClick={() => { setAuthMode("login"); setScreen("auth"); }}
                className="text-xs font-semibold hover:text-[#00e5ff] transition cursor-pointer"
              >
                Login
              </button>
              <button 
                onClick={() => { setAuthMode("register"); setScreen("auth"); }}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-[#00e5ff] text-black hover:bg-[#00e5ff]/90 transition cursor-pointer"
              >
                Register
              </button>
            </div>
          </header>

          {/* Landing Body Content */}
          <main className="w-full max-w-7xl mx-auto flex-grow flex flex-col justify-center items-center py-20 text-center gap-8 z-10">
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#00e5ff]/20 bg-[#00e5ff]/10 text-[#00e5ff] text-xs font-semibold tracking-wider uppercase font-display"
            >
              <Sparkle className="w-3.5 h-3.5 animate-pulse" />
              Automated AWS MLOps Ecosystem
            </motion.div>

            <motion.h1 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-5xl md:text-7xl font-black font-display tracking-tight bg-gradient-to-b from-white via-slate-200 to-slate-500 bg-clip-text text-transparent py-2 leading-none max-w-4xl"
            >
              SageFlow
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg md:text-xl font-medium text-slate-300 max-w-3xl leading-relaxed"
            >
              Build, Train, Deploy and Monitor Machine Learning Models Automatically on AWS.
            </motion.p>

            <motion.p 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-sm text-slate-400 max-w-2xl leading-relaxed"
            >
              SageFlow automates the entire MLOps lifecycle. Upload raw tabular files, auto-detect classification or regression tasks, validate columns schema, spin up SageMaker training jobs, evaluate test splits, and deploy Real-Time endpoints with zero-downtime and live CloudWatch telemetry monitoring.
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="flex flex-wrap gap-4 justify-center mt-4"
            >
              <button 
                onClick={() => { setAuthMode("login"); setScreen("auth"); }}
                className="px-8 py-4 rounded-xl bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] text-black font-bold hover:scale-102 transition shadow-lg flex items-center gap-2 cursor-pointer text-sm font-display"
              >
                Get Started <ArrowRight className="w-4 h-4" />
              </button>
              <a 
                href="https://github.com/yeshrutha/SageFlow" 
                target="_blank"
                className="px-8 py-4 rounded-xl border border-white/10 bg-white/5 font-semibold hover:bg-white/10 transition cursor-pointer text-sm"
              >
                Read Documentation
              </a>
            </motion.div>
          </main>

          {/* Simple, Professional Capabilities Bento Cards */}
          <section id="features" className="w-full max-w-7xl mx-auto py-16 grid grid-cols-1 md:grid-cols-3 gap-6 z-10 border-t border-white/5">
            <div className="glass-card p-6 rounded-2xl border border-white/5">
              <div className="w-10 h-10 rounded-full bg-[#00e5ff]/10 flex items-center justify-center text-[#00e5ff] mb-4">
                <Database className="w-5 h-5" />
              </div>
              <h4 className="font-display font-semibold text-lg text-white">Dynamic Schema Profiling</h4>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Audits CSV columns, missing-value percentage counts, formats, and auto-detects ML task types (Binary Classification, Multiclass, Regression).
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-white/5">
              <div className="w-10 h-10 rounded-full bg-[#ee9b00]/10 flex items-center justify-center text-[#ee9b00] mb-4">
                <Cpu className="w-5 h-5" />
              </div>
              <h4 className="font-display font-semibold text-lg text-white">SageMaker Pipelines</h4>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Managed S3 dataset updates trigger validation Lambdas, preprocessing containers, XGBoost training estimators, and metric condition check scoring.
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-white/5">
              <div className="w-10 h-10 rounded-full bg-[#00c853]/10 flex items-center justify-center text-[#00c853] mb-4">
                <Globe className="w-5 h-5" />
              </div>
              <h4 className="font-display font-semibold text-lg text-white">Zero-Downtime Serving</h4>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Approve newly generated models to execute zero-downtime rolling updates on Real-Time endpoints with automatic rollbacks.
              </p>
            </div>
          </section>

          {/* Footer */}
          <footer className="w-full max-w-7xl mx-auto border-t border-white/5 pt-8 mt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-500 z-10">
            <div>&copy; 2026 SageFlow MLOps. Developed as a professional AWS cloud serving solution.</div>
            <div className="flex gap-6">
              <a href="https://github.com/yeshrutha/SageFlow" target="_blank" className="hover:text-white transition">GitHub Repository</a>
              <a href="#" className="hover:text-white transition">Privacy Policy</a>
              <a href="#" className="hover:text-white transition">Terms of Service</a>
            </div>
          </footer>
        </div>
      )}

      {/* SCREEN 2: LOGIN / REGISTER (SECURE FORM) */}
      {screen === "auth" && (
        <div className="min-h-screen flex items-center justify-center p-6 z-10 relative">
          <button 
            onClick={() => setScreen("landing")}
            className="absolute top-8 left-8 flex items-center gap-2 text-sm text-slate-400 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </button>
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md glass-panel rounded-2xl border border-white/10 p-8 shadow-2xl z-20"
          >
            <div className="text-center mb-6">
              <div className="w-11 h-11 rounded-lg bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] flex items-center justify-center text-black font-extrabold text-xl mx-auto shadow-lg mb-3 font-display">S</div>
              <h3 className="text-xl font-bold font-display tracking-tight text-white">
                {authMode === "login" && "Login to SageFlow"}
                {authMode === "register" && "Create Developer Account"}
                {authMode === "forgot" && "Recover Account Password"}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {authMode === "login" && "Enter your email credentials to access workspace dashboard"}
                {authMode === "register" && "Access professional MLOps pipeline hosting"}
                {authMode === "forgot" && "Instructions will be emailed to your inbox"}
              </p>
            </div>

            {authError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg flex items-center gap-2">
                <AlertTriangle className="w-4.5 h-4.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
              {authMode === "register" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Full Name</label>
                  <input 
                    type="text" 
                    placeholder="John Doe" 
                    required 
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full bg-[#0d121f] border border-white/10 rounded-lg p-3 text-sm outline-none text-white focus:border-[#00e5ff]" 
                  />
                </div>
              )}
              
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Email Address</label>
                <input 
                  type="email" 
                  placeholder="name@company.com" 
                  required 
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full bg-[#0d121f] border border-white/10 rounded-lg p-3 text-sm outline-none text-white focus:border-[#00e5ff]" 
                />
              </div>

              {authMode !== "forgot" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-slate-400">Password</label>
                    {authMode === "login" && (
                      <span onClick={() => setAuthMode("forgot")} className="text-xs text-[#00e5ff] hover:underline cursor-pointer">Forgot?</span>
                    )}
                  </div>
                  <input 
                    type="password" 
                    placeholder="••••••••" 
                    required 
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full bg-[#0d121f] border border-white/10 rounded-lg p-3 text-sm outline-none text-white focus:border-[#00e5ff]" 
                  />
                </div>
              )}

              <button type="submit" className="w-full bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] text-black py-3 rounded-lg font-bold hover:scale-101 active:scale-99 transition mt-2 shadow-lg btn-glow font-display">
                {authMode === "login" && "Sign In"}
                {authMode === "register" && "Register Workspace"}
                {authMode === "forgot" && "Send Reset Link"}
              </button>
            </form>

            <div className="text-center text-xs text-slate-400 mt-6 border-t border-white/5 pt-4">
              {authMode === "login" ? (
                <>New to SageFlow? <span onClick={() => setAuthMode("register")} className="text-[#00e5ff] hover:underline cursor-pointer">Create account</span></>
              ) : (
                <>Already registered? <span onClick={() => setAuthMode("login")} className="text-[#00e5ff] hover:underline cursor-pointer">Sign in</span></>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* SCREEN 3: MAIN DASHBOARD */}
      {screen === "dashboard" && (
        <div className="min-h-screen flex z-10 relative">
          
          {/* Sidebar Navigation */}
          <aside className="w-72 border-r border-white/5 bg-[#090d16] p-6 flex flex-col justify-between fixed top-0 bottom-0 z-20">
            <div className="flex flex-col gap-6">
              {/* Logo & Version */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8.5 h-8.5 rounded-lg bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] flex items-center justify-center text-black font-extrabold text-lg shadow-lg">S</div>
                  <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent font-display">SageFlow</span>
                </div>
                <div className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#00e5ff] font-display">SaaS PRO</div>
              </div>

              {/* Workspace Selector (Multi-Project Scoping!) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Active Workspace</label>
                <div className="flex items-center gap-2">
                  <select 
                    value={selectedProject?.id || ""}
                    onChange={(e) => {
                      const proj = projects.find(p => p.id === e.target.value);
                      if (proj) setSelectedProject(proj);
                    }}
                    className="bg-[#0e1422] border border-white/10 rounded-lg p-2.5 text-xs text-white outline-none w-full cursor-pointer focus:border-[#00e5ff]"
                  >
                    {projects.map(proj => (
                      <option key={proj.id} value={proj.id}>{proj.name}</option>
                    ))}
                  </select>
                  <button 
                    onClick={() => setShowAddProject(true)}
                    className="p-2.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white transition cursor-pointer"
                    title="Create New Project"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sidebar Tabs */}
              <nav className="flex flex-col gap-0.5 mt-2">
                {[
                  { id: "overview", label: "Dashboard", icon: Layers },
                  { id: "upload", label: "Datasets Ingest", icon: UploadCloud },
                  { id: "pipeline", label: "Pipeline DAG", icon: GitBranch },
                  { id: "models", label: "Model Registry", icon: Cpu },
                  { id: "deployments", label: "Deployments", icon: Globe },
                  { id: "logs", label: "Searchable Logs", icon: ConsoleIcon },
                  { id: "api", label: "API Explorer", icon: Terminal },
                  { id: "monitoring", label: "Monitoring Telemetry", icon: LineChart },
                  { id: "settings", label: "Settings", icon: Settings }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold border border-transparent transition-all cursor-pointer ${activeTab === item.id ? "bg-[#00e5ff]/10 border-[#00e5ff]/20 text-white font-bold" : "text-slate-400 hover:text-white hover:bg-white/5"}`}
                  >
                    <item.icon className={`w-4 h-4 ${activeTab === item.id ? "text-[#00e5ff]" : "text-slate-400"}`} />
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Sidebar User Footer */}
            <div className="border-t border-white/5 pt-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#00e5ff]/20 border border-[#00e5ff]/40 flex items-center justify-center text-[#00e5ff] text-xs font-bold font-display">
                  {user?.name?.[0]?.toUpperCase() || "D"}
                </div>
                <div className="flex flex-col max-w-[140px]">
                  <span className="text-xs font-bold text-white truncate">{user?.name || "Demo User"}</span>
                  <span className="text-[10px] text-slate-500 truncate">{user?.email || "demo@sageflow.io"}</span>
                </div>
              </div>
              <button 
                onClick={handleLogout}
                className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-red-500/10 hover:border-red-500/20 text-slate-400 hover:text-red-400 transition cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Main workspace container */}
          <main className="ml-72 flex-grow min-h-screen flex flex-col">
            
            {/* Top Workspace Navbar */}
            <header className="h-16 border-b border-white/5 bg-[#070b13]/70 backdrop-blur-md px-8 flex justify-between items-center sticky top-0 z-10">
              {/* Stepper Stage Indicator */}
              <div className="flex flex-col">
                <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Project: {selectedProject?.name}</span>
                <span className="text-xs font-bold text-[#00e5ff] flex items-center gap-2 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#00e5ff] animate-pulse"></span>
                  {activeDataset ? `Dataset active: ${activeDataset.name}` : "Awaiting Dataset Ingestion"}
                </span>
              </div>

              {/* Nav Utilities */}
              <div className="flex items-center gap-4 relative">
                {/* Search query trigger */}
                <button 
                  onClick={() => setIsCommandPaletteOpen(true)}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                  title="Search Palette"
                >
                  <Search className="w-4 h-4" />
                </button>

                {/* Theme Toggle */}
                <button 
                  onClick={handleThemeChange}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                {/* Notifications Bell */}
                <div className="relative">
                  <button 
                    onClick={() => setShowNotifications(prev => !prev)}
                    className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer relative"
                  >
                    <Bell className="w-4 h-4" />
                    {notifications.some(n => n.unread) && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-[#090b11]"></span>
                    )}
                  </button>

                  <AnimatePresence>
                    {showNotifications && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute right-0 mt-3 w-80 glass-panel rounded-xl border border-white/10 shadow-2xl p-4 z-30"
                      >
                        <h4 className="font-semibold text-sm mb-2 border-b border-white/5 pb-2 flex justify-between items-center text-white">
                          Notifications
                          <span className="text-[10px] text-[#00e5ff] hover:underline cursor-pointer" onClick={() => setNotifications(prev => prev.map(n => ({...n, unread: false})))}>Mark all read</span>
                        </h4>
                        <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto">
                          {notifications.map(n => (
                            <div key={n.id} className={`p-2.5 rounded-lg border text-xs leading-relaxed relative ${n.unread ? "bg-white/5 border-white/5 font-medium text-white" : "bg-transparent border-transparent text-slate-400"}`}>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`w-1.5 h-1.5 rounded-full ${n.type === "success" ? "bg-green-500" : n.type === "error" ? "bg-red-500" : "bg-[#00e5ff]"}`}></span>
                                <span className="font-semibold capitalize">{n.type}</span>
                                <span className="text-[10px] text-slate-500 ml-auto">{n.time}</span>
                              </div>
                              <div>{n.text}</div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </header>

            {/* TAB CONTENT HOOKS */}
            <div className="p-8 flex-grow">
              
              {/* MODAL: ADD NEW PROJECT */}
              {showAddProject && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full max-w-md glass-panel border border-white/10 rounded-2xl p-6 shadow-2xl"
                  >
                    <h3 className="text-lg font-bold font-display text-white mb-2">Create New MLOps Project</h3>
                    <form onSubmit={createProject} className="flex flex-col gap-4 mt-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-400">Project Name</label>
                        <input 
                          type="text" 
                          placeholder="Fraud Classification" 
                          required 
                          value={newProjectName}
                          onChange={(e) => setNewProjectName(e.target.value)}
                          className="bg-[#0e1422] border border-white/10 rounded-lg p-2.5 text-xs text-white outline-none focus:border-[#00e5ff]"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-400">Description</label>
                        <textarea 
                          placeholder="Flag fraud transaction nodes in S3." 
                          rows={3}
                          value={newProjectDesc}
                          onChange={(e) => setNewProjectDesc(e.target.value)}
                          className="bg-[#0e1422] border border-white/10 rounded-lg p-2.5 text-xs text-white outline-none focus:border-[#00e5ff]"
                        />
                      </div>
                      <div className="flex justify-end gap-3 mt-2">
                        <button 
                          type="button" 
                          onClick={() => setShowAddProject(false)}
                          className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-xs font-semibold hover:bg-white/10 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit" 
                          className="px-4 py-2 bg-[#00e5ff] text-black font-bold rounded-lg text-xs hover:scale-102 transition cursor-pointer"
                        >
                          Create Project
                        </button>
                      </div>
                    </form>
                  </motion.div>
                </div>
              )}

              {/* EMPTY STATE CHECKS: Active for all pages except Datasets Ingest & Settings if no dataset is uploaded */}
              {!activeDataset && activeTab !== "upload" && activeTab !== "settings" ? (
                <div className="max-w-xl mx-auto text-center mt-20 flex flex-col items-center gap-6">
                  <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[#00e5ff] shadow-lg animate-float">
                    <Database className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-2xl text-white">Ingestion & Model Required</h3>
                    <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                      This workspace is empty. To activate the Overview, Pipeline, Registry, and Deployments dashboards, please upload a tabular dataset file first.
                    </p>
                  </div>
                  <button 
                    onClick={() => setActiveTab("upload")}
                    className="px-6 py-3 bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] text-black font-bold rounded-xl text-xs hover:scale-102 transition shadow-lg btn-glow cursor-pointer font-display"
                  >
                    Go to Datasets Ingest Tab
                  </button>
                </div>
              ) : (
                <>
                  {/* TAB: DATASETS INGEST */}
                  {activeTab === "upload" && (
                    <div className="max-w-4xl mx-auto flex flex-col gap-6">
                      <div className="glass-card rounded-2xl p-8 border border-white/5">
                        <h2 className="font-display font-semibold text-2xl text-white">Datasets Ingestion Registry</h2>
                        <p className="text-sm text-slate-400 mt-1 mb-6">Upload raw training datasets directly to secure S3 storage pipelines under the project scope.</p>

                        {datasets.length > 0 && (
                          <div className="mb-6 flex flex-col gap-2">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Ingested Files List</span>
                            <div className="grid grid-cols-1 gap-2">
                              {datasets.map(d => (
                                <div key={d.id} className={`flex items-center justify-between p-3.5 rounded-xl border transition cursor-pointer ${activeDataset?.id === d.id ? "bg-[#00e5ff]/5 border-[#00e5ff]/30 text-white" : "bg-white/2 border-white/5 text-slate-400 hover:text-white"}`}>
                                  <div onClick={() => { setActiveDataset(d); setSelectedTarget(d.targetColumn); }} className="flex items-center gap-3 flex-grow">
                                    <FileText className="w-5 h-5 text-[#00e5ff]" />
                                    <div className="flex flex-col">
                                      <span className="text-xs font-bold text-white">{d.name}</span>
                                      <span className="text-[10px] text-slate-500">{d.rows} rows | {d.columns.length} features | Uploaded {new Date(d.uploadTime).toLocaleDateString()}</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <button 
                                      onClick={() => deleteDataset(d.id)}
                                      className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-red-500/20 hover:text-red-400 transition cursor-pointer"
                                      title="Delete Dataset"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {uploadState === "idle" && (
                          <div 
                            onDragEnter={handleDrag}
                            onDragOver={handleDrag}
                            onDragLeave={handleDrag}
                            onDrop={handleFileDrop}
                            className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all flex flex-col items-center justify-center cursor-pointer ${dragActive ? "border-[#00e5ff] bg-[#00e5ff]/5" : "border-white/10 hover:border-[#00e5ff] hover:bg-[#00e5ff]/2"}`}
                          >
                            <UploadCloud className="w-16 h-16 text-[#00e5ff] mb-4 animate-bounce" />
                            <h4 className="font-semibold text-lg mb-1 text-white">Drag and drop file here</h4>
                            <p className="text-xs text-slate-400 mb-4">Supports standard CSV formats with header rows (Max 20MB)</p>
                            
                            <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
                              <label className="px-5 py-2.5 bg-[#00e5ff] rounded-xl text-xs font-bold text-black shadow-lg cursor-pointer hover:scale-102 transition shadow-primary-glow btn-glow font-display">
                                Browse Local File
                                <input type="file" id="csv-file-input" onChange={handleFileSelectChange} className="hidden" accept=".csv" />
                              </label>
                              <span className="text-xs text-slate-500">or</span>
                              <button 
                                onClick={loadSampleDataset}
                                className="text-xs text-[#00e5ff] hover:underline font-bold cursor-pointer"
                              >
                                Load Sample Training Dataset
                              </button>
                            </div>
                          </div>
                        )}

                        {uploadState === "uploading" && (
                          <div className="border border-white/5 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-4">
                            <Loader2 className="w-10 h-10 text-[#00e5ff] animate-spin" />
                            <h4 className="font-semibold text-base text-white">Uploading raw file to S3 storage bucket...</h4>
                            <div className="w-full max-w-md bg-white/5 rounded-full h-2 overflow-hidden border border-white/5">
                              <div className="bg-[#00e5ff] h-full transition-all duration-150" style={{ width: `${uploadProgress}%` }}></div>
                            </div>
                            <div className="text-xs text-slate-500">{uploadProgress}% complete</div>
                          </div>
                        )}

                        {uploadState === "completed" && activeDataset && (
                          <div className="flex flex-col gap-6 animate-fadeIn">
                            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <CheckCircle2 className="w-6 h-6 text-green-400" />
                                <div>
                                  <div className="font-bold text-sm text-white">File Upload Successful</div>
                                  <div className="text-xs text-slate-400">{activeDataset.name} parsed and registered in S3 location.</div>
                                </div>
                              </div>
                              <button onClick={() => setUploadState("idle")} className="text-xs text-slate-500 hover:text-white">Upload Another</button>
                            </div>

                            {/* Schema Statistics Analysis */}
                            <div className="border border-white/5 rounded-xl p-5 bg-[#0d121f]">
                              <h4 className="font-semibold text-sm mb-3 text-white">Dynamic Dataset Schema Analysis</h4>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5 text-center">
                                <div className="bg-white/2 border border-white/5 rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Total Rows</div>
                                  <div className="text-xl font-bold mt-1 text-white">{activeDataset.rows}</div>
                                </div>
                                <div className="bg-white/2 border border-white/5 rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Numeric Columns</div>
                                  <div className="text-xl font-bold mt-1 text-[#00e5ff]">{activeDataset.numericColumns?.length || 0}</div>
                                </div>
                                <div className="bg-white/2 border border-white/5 rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Categorical Columns</div>
                                  <div className="text-xl font-bold mt-1 text-[#ee9b00]">{activeDataset.categoricalColumns?.length || 0}</div>
                                </div>
                                <div className="bg-white/2 border border-white/5 rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Auto-detected ML Task</div>
                                  <div className="text-xs font-bold mt-2 text-green-400 uppercase truncate">{activeDataset.taskType}</div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between mb-3 text-xs">
                                <span className="font-semibold text-slate-400">Select Target Column (Y-Label):</span>
                                <select 
                                  value={selectedTarget}
                                  onChange={(e) => setSelectedTarget(e.target.value)}
                                  className="bg-[#121622] border border-white/10 rounded px-2.5 py-1 text-white outline-none cursor-pointer"
                                >
                                  {activeDataset.columns.map(col => (
                                    <option key={col} value={col}>{col}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Data Preview Table */}
                              <div className="overflow-x-auto border border-white/5 rounded-lg mt-4">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-white/2 border-b border-white/5 text-slate-400 font-semibold">
                                      {activeDataset.columns.slice(0, 6).map(col => (
                                        <th key={col} className="p-2.5">{col}</th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {activeDataset.preview?.map((row, idx) => (
                                      <tr key={idx} className="border-b border-white/5 last:border-b-0 hover:bg-white/1">
                                        {activeDataset.columns.slice(0, 6).map(col => (
                                          <td key={col} className="p-2.5 text-slate-400 max-w-[120px] truncate">{row[col]}</td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            <button 
                              onClick={executeRetrain}
                              className="w-full bg-gradient-to-r from-[#00e5ff] to-[#ee9b00] text-black py-3.5 rounded-xl font-bold hover:scale-101 shadow-lg btn-glow flex items-center justify-center gap-2 cursor-pointer font-display"
                            >
                              Execute AWS MLOps Training Pipeline <Play className="w-3.5 h-3.5 fill-black" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB: DASHBOARD OVERVIEW */}
                  {activeTab === "overview" && activeDataset && (
                    <div className="flex flex-col gap-6 animate-fadeIn">
                      {/* Top Metrics Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        {[
                          { label: "Active Project", val: selectedProject?.name || "N/A", desc: `Task: ${selectedProject?.taskType || "Classification"}`, color: "text-white text-xl truncate" },
                          { label: "Active Dataset", val: activeDataset.name, desc: `${activeDataset.rows} rows | ${activeDataset.columns.length} columns`, color: "text-[#00e5ff] text-base truncate" },
                          { label: "Active Deployments", val: deployments.length > 0 ? deployments[0].activeVersion : "None", desc: deployments.length > 0 ? "Serving real-time traffic" : "Endpoint inactive", color: deployments.length > 0 ? "text-green-400 text-4xl" : "text-slate-400 text-4xl" },
                          { label: "Performance Accuracy", val: models[0]?.accuracy ? (models[0].accuracy * 100).toFixed(1) + "%" : "--", desc: models[0]?.auc ? `ROC-AUC: ${models[0].auc.toFixed(3)}` : "No model registered", color: "text-[#ee9b00] text-4xl" }
                        ].map((stat, idx) => (
                          <div key={idx} className="glass-card rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
                            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{stat.label}</div>
                            <div className={`font-extrabold mt-3 font-display ${stat.color}`}>{stat.val}</div>
                            <div className="text-xs text-slate-400 mt-2">{stat.desc}</div>
                          </div>
                        ))}
                      </div>

                      {/* Charts Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="glass-card rounded-2xl p-6 md:col-span-2 border border-white/5">
                          <div className="flex justify-between items-center mb-4">
                            <h3 className="font-display font-semibold text-base text-white">Live Endpoint Latency Alarms</h3>
                            <span className="text-xs text-green-400 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 animate-pulse" /> CloudWatch</span>
                          </div>
                          <div className="h-64">
                            {monitoringData.length > 0 ? (
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={monitoringData}>
                                  <defs>
                                    <linearGradient id="colorLatency" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3}/>
                                      <stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/>
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                  <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                                  <Tooltip contentStyle={{ background: '#0d1017', borderColor: 'var(--border)' }} />
                                  <Area type="monotone" dataKey="latency" stroke="var(--accent)" fillOpacity={1} fill="url(#colorLatency)" name="Latency (ms)" />
                                </AreaChart>
                              </ResponsiveContainer>
                            ) : (
                              <div className="text-center text-xs text-slate-500 mt-20">Awaiting telemetry logs...</div>
                            )}
                          </div>
                        </div>

                        {/* Recent pipelines execution */}
                        <div className="glass-card rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
                          <div>
                            <h3 className="font-display font-semibold text-base text-white flex items-center gap-2 mb-4">
                              <GitBranch className="w-4.5 h-4.5 text-[#00e5ff]" /> Pipeline Operations
                            </h3>
                            <div className="flex flex-col gap-3">
                              {pipelineRuns.slice(0, 2).map((run, rIdx) => (
                                <div key={rIdx} className="p-3 bg-white/2 border border-white/5 rounded-xl text-xs">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="font-mono font-bold text-white">{run.id}</span>
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-semibold ${run.status === "Success" ? "bg-green-500/15 text-green-400" : run.status === "Running" ? "bg-yellow-500/15 text-yellow-400 animate-pulse" : "bg-red-500/15 text-red-400"}`}>{run.status}</span>
                                  </div>
                                  <div className="text-slate-500 text-[10px]">Dataset: {run.dataset}</div>
                                </div>
                              ))}
                              {pipelineRuns.length === 0 && (
                                <div className="text-center text-xs text-slate-500 py-8">No runs completed.</div>
                              )}
                            </div>
                          </div>
                          <button 
                            onClick={() => setActiveTab("pipeline")}
                            className="w-full mt-4 bg-white/5 border border-white/10 hover:bg-white/10 text-xs py-2.5 rounded-xl transition cursor-pointer"
                          >
                            Open Visual DAG
                          </button>
                        </div>
                      </div>

                      {/* Models Table */}
                      <div className="glass-card rounded-2xl p-6 border border-white/5">
                        <h3 className="font-display font-semibold text-base text-white mb-4">Trained Models Version Index</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-white/5 text-slate-500 font-semibold">
                                <th className="pb-3">Version</th>
                                <th className="pb-3">Accuracy</th>
                                <th className="pb-3">F1 Score</th>
                                <th className="pb-3">ROC-AUC</th>
                                <th className="pb-3">Created</th>
                                <th className="pb-3">Dataset</th>
                                <th className="pb-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {models.map((model, idx) => (
                                <tr key={idx} className="border-b border-white/5 last:border-b-0 hover:bg-white/1 transition-all">
                                  <td className="py-3 font-semibold text-[#00e5ff]">{model.version}</td>
                                  <td className="py-3 font-medium text-white">{(model.accuracy * 100).toFixed(1)}%</td>
                                  <td className="py-3 text-slate-400">{(model.f1 * 100).toFixed(1)}%</td>
                                  <td className="py-3 text-slate-400">{model.auc.toFixed(3)}</td>
                                  <td className="py-3 text-slate-500">{new Date(model.created).toLocaleDateString()}</td>
                                  <td className="py-3 text-slate-500 truncate max-w-[120px]">{model.dataset}</td>
                                  <td className="py-3 text-right">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${model.deploymentStatus === "Approved" ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-white/5 text-slate-500"}`}>
                                      {model.deploymentStatus}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                              {models.length === 0 && (
                                <tr>
                                  <td colSpan={7} className="text-center text-slate-500 py-6">No model packages registered.</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: VISUAL PIPELINE */}
                  {activeTab === "pipeline" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      {currentDeployStep && (
                        <div className="p-4 bg-primary/10 border border-primary/20 rounded-xl flex items-center gap-3 animate-pulse">
                          <Loader2 className="w-5 h-5 text-primary animate-spin" />
                          <span className="text-xs font-semibold text-foreground">{currentDeployStep}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* Visual DAG Nodes Panel */}
                        <div className="glass-card rounded-2xl p-6 md:col-span-2 flex flex-col justify-between min-h-[500px] border border-white/5">
                          <div>
                            <div className="flex justify-between items-center mb-6">
                              <h3 className="font-display font-semibold text-lg text-white">Visual Pipeline Execution DAG</h3>
                              <span className="text-xs text-slate-500">Event: S3 Ingest Triggered</span>
                            </div>
                            
                            <div className="flex flex-col gap-8 items-center py-4 relative">
                              <div className="absolute top-4 bottom-4 w-0.5 bg-white/5 z-0"></div>
                              
                              {[
                                `1. S3 Ingest (${activeDataset.name})`,
                                "2. Lambda validate_data",
                                "3. SageMaker Preprocessing",
                                "4. SageMaker XGBoost Training",
                                "5. SageMaker Evaluation",
                                "6. Accuracy Condition Check",
                                "7. SageMaker Model Registry",
                                "8. Endpoint Config Deploy",
                                "9. CloudWatch Monitoring"
                              ].map((node, idx) => (
                                <div 
                                  key={idx}
                                  className={`w-72 rounded-xl py-3 px-4 border text-center z-10 font-semibold text-xs transition-all duration-500 ${nodeStates[idx] === "completed" ? "bg-green-500/10 border-green-500/30 text-green-400 shadow-lg" : nodeStates[idx] === "running" ? "bg-yellow-500/10 border-yellow-500/40 text-yellow-400 shadow-lg run-glow" : "bg-[#121622] border-white/5 text-slate-500"}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span>{node}</span>
                                    {nodeStates[idx] === "completed" && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                                    {nodeStates[idx] === "running" && <Loader2 className="w-4 h-4 text-yellow-400 animate-spin" />}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {showApprovalBox && models.length > 0 && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="mt-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex items-center justify-between"
                            >
                              <div>
                                <div className="font-bold text-sm text-white">Retrained Model Awaiting Approval</div>
                                <div className="text-xs text-slate-400 mt-1">Accuracy score ({models[0].accuracy * 100}%) meets baseline criteria.</div>
                              </div>
                              <button 
                                onClick={() => approveAndDeploy(models[0].id)}
                                className="px-5 py-2.5 bg-green-500 text-black font-bold rounded-lg text-xs hover:scale-102 transition cursor-pointer"
                              >
                                Approve & Deploy Endpoint
                              </button>
                            </motion.div>
                          )}
                        </div>

                        {/* Logs Panel */}
                        <div className="glass-card rounded-2xl p-6 flex flex-col h-[500px] border border-white/5">
                          <h3 className="font-display font-semibold text-base text-white mb-3">Live Service Logs</h3>
                          <div className="flex-grow bg-[#090b10] border border-white/5 rounded-xl p-4 font-mono text-[10px] text-accent overflow-y-auto flex flex-col gap-2 leading-normal">
                            {logs.map((log, idx) => (
                              <div key={idx} className="flex gap-2">
                                <span className="text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                                <span className="text-[#00e5ff]">{log.text}</span>
                              </div>
                            ))}
                            {logs.length === 0 && (
                              <div className="text-center text-slate-500 mt-20">Awaiting execution logs...</div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: MODELS REGISTRY */}
                  {activeTab === "models" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      <div className="flex justify-between items-center">
                        <h3 className="font-display font-semibold text-xl text-white">Model Registry Package Group</h3>
                        <button 
                          onClick={() => setActiveTab("compare")}
                          className="px-4 py-2 border border-white/10 bg-white/5 rounded-lg text-xs font-semibold hover:bg-white/10 transition cursor-pointer"
                        >
                          Compare Models Side-by-Side
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {models.map((model, idx) => (
                          <div key={idx} className={`glass-card rounded-2xl p-6 border relative border-white/5 ${model.deploymentStatus === "Approved" ? "border-green-500/30" : ""}`}>
                            {model.deploymentStatus === "Approved" && (
                              <span className="absolute top-4 right-4 bg-green-500/10 text-green-400 border border-green-500/30 text-[9px] font-bold px-2 py-0.5 rounded-full">ACTIVE ENDPOINT</span>
                            )}
                            <h4 className="font-display font-bold text-lg text-white">{model.name}</h4>
                            <div className="text-xs text-slate-500 mt-1">Version: {model.version} | Registered {new Date(model.created).toLocaleString()}</div>
                            
                            <div className="grid grid-cols-5 gap-2 my-5 text-center">
                              {[
                                { name: "Accuracy", val: (model.accuracy * 100).toFixed(1) + "%" },
                                { name: "Precision", val: (model.precision * 100).toFixed(1) + "%" },
                                { name: "Recall", val: (model.recall * 100).toFixed(1) + "%" },
                                { name: "F1 Score", val: (model.f1 * 100).toFixed(1) + "%" },
                                { name: "ROC-AUC", val: model.auc.toFixed(3) }
                              ].map((metric, mIdx) => (
                                <div key={mIdx} className="bg-white/2 border border-white/5 rounded-lg p-2">
                                  <div className="text-[9px] font-semibold text-slate-500 uppercase">{metric.name}</div>
                                  <div className="text-sm font-bold mt-1 text-white">{metric.val}</div>
                                </div>
                              ))}
                            </div>

                            <div className="flex gap-3 justify-end border-t border-white/5 pt-4">
                              <button className="px-3.5 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-lg text-xs font-semibold transition cursor-pointer">Download weights</button>
                              {model.deploymentStatus !== "Approved" && (
                                <button 
                                  onClick={() => approveAndDeploy(model.id)}
                                  className="px-3.5 py-1.5 bg-[#00e5ff] text-black rounded-lg text-xs font-bold shadow-lg hover:scale-102 transition cursor-pointer font-display"
                                >
                                  Deploy serving
                                </button>
                              )}
                              <button 
                                onClick={() => deleteModel(model.id)}
                                className="px-3.5 py-1.5 bg-white/5 border border-white/10 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/20 rounded-lg text-xs font-semibold transition cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB: COMPARE MODELS */}
                  {activeTab === "compare" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      <div className="flex items-center gap-3">
                        <button onClick={() => setActiveTab("models")} className="text-slate-400 hover:text-white cursor-pointer"><ArrowLeft className="w-5 h-5" /></button>
                        <h3 className="font-display font-semibold text-xl text-white font-display">Model Performance Comparison</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="glass-card rounded-2xl p-6 md:col-span-2 border border-white/5">
                          <h4 className="font-display font-semibold text-base mb-4 text-white">Metrics comparison (%)</h4>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={[
                                { name: "Accuracy", v1: 75.0, v2: 82.5 },
                                { name: "Precision", v1: 74.0, v2: 81.8 },
                                { name: "Recall", v1: 73.5, v2: 80.4 },
                                { name: "F1 Score", v1: 73.7, v2: 81.2 }
                              ]}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                                <YAxis stroke="var(--text-muted)" fontSize={11} />
                                <Tooltip contentStyle={{ background: '#0d1017', borderColor: 'var(--border)' }} />
                                <Legend />
                                <Bar dataKey="v1" fill="rgba(108, 99, 255, 0.4)" name="v1 Baseline" />
                                <Bar dataKey="v2" fill="var(--primary)" name="v2 Approved Target" />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        <div className="glass-card rounded-2xl p-6 border border-white/5 flex flex-col justify-between text-center relative overflow-hidden">
                          <div className="absolute -top-16 -right-16 w-32 h-32 bg-green-500/10 rounded-full blur-2xl"></div>
                          <div>
                            <span className="bg-green-500/10 text-green-400 border border-green-500/20 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">WINNER SELECTED</span>
                            <h4 className="font-display font-bold text-xl text-green-400 mt-4">{selectedProject?.name.replace(" ", "") || "xgboost"}-v2</h4>
                            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                              This version showed improvements across all performance parameters. Target weights shifted to this package group.
                            </p>
                          </div>

                          <div className="bg-white/2 border border-white/5 rounded-xl p-4 my-4 flex items-center justify-between text-left">
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">Comparison Outcome</div>
                              <div className="text-xs font-bold text-white mt-0.5">Approved for Endpoint Auto-Swap</div>
                            </div>
                            <CheckCircle2 className="w-5 h-5 text-green-400" />
                          </div>

                          <button 
                            onClick={() => {
                              if (models.length > 0) approveAndDeploy(models[0].id);
                            }}
                            className="w-full bg-green-500 text-black font-bold py-2.5 rounded-xl text-xs hover:scale-102 transition cursor-pointer font-display"
                          >
                            Push Winner to Endpoint
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: DEPLOYMENTS */}
                  {activeTab === "deployments" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      <div className="glass-card rounded-2xl p-6 border border-white/5">
                        <h3 className="font-display font-semibold text-lg text-white mb-4">Production Model Hosting Endpoint</h3>
                        
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-5">
                          <div className="flex flex-col">
                            <span className="text-xs text-slate-500">Real-time inference endpoint URL</span>
                            <span className="text-xs font-mono text-[#00e5ff] mt-1 select-all">{deployments[0]?.endpointUrl || "https://api.sageflow.io/v1/endpoints/inactive"}</span>
                          </div>
                          <div className="flex gap-3">
                            <button className="px-4 py-2 border border-white/10 bg-white/5 rounded-lg text-xs font-semibold hover:bg-white/10 transition cursor-pointer">Configure Autoscaling</button>
                            <button className="px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs font-bold hover:scale-102 transition cursor-pointer">Teardown Endpoint</button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                          <div className="bg-[#121622] border border-white/5 rounded-xl p-4">
                            <div className="text-xs text-slate-500">Target Model</div>
                            <div className="text-base font-bold text-[#00e5ff] mt-1">{deployments[0]?.activeModel || "None"}</div>
                          </div>
                          <div className="bg-[#121622] border border-white/5 rounded-xl p-4">
                            <div className="text-xs text-slate-500">Compute Instance type</div>
                            <div className="text-base font-bold text-white mt-1">ml.t2.medium</div>
                          </div>
                          <div className="bg-[#121622] border border-white/5 rounded-xl p-4">
                            <div className="text-xs text-slate-500">Autoscaling status</div>
                            <div className="text-base font-bold text-green-400 mt-1">Active (1 - 3 instances)</div>
                          </div>
                        </div>
                      </div>

                      {/* Version history */}
                      <div className="glass-card rounded-2xl p-6 border border-white/5">
                        <h3 className="font-display font-semibold text-lg text-white mb-4">Endpoint Deployment Version History</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-white/5 text-slate-500 text-xs font-semibold">
                                <th className="pb-3">Version</th>
                                <th className="pb-3">Model Package</th>
                                <th className="pb-3">Deployment Status</th>
                                <th className="pb-3">Traffic Weight</th>
                                <th className="pb-3">Deployed Date</th>
                                <th className="pb-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {models.map((model, idx) => (
                                <tr key={idx} className="border-b border-white/5 last:border-b-0 hover:bg-white/1 text-xs">
                                  <td className="py-3 font-semibold text-white">{model.version}</td>
                                  <td className="py-3 font-mono text-slate-400">{model.name}-pkg</td>
                                  <td className="py-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${model.deploymentStatus === "Approved" ? "bg-green-500/10 text-green-400" : "bg-white/5 text-slate-500"}`}>{model.deploymentStatus}</span>
                                  </td>
                                  <td className="py-3 font-bold text-white">{model.deploymentStatus === "Approved" ? "100%" : "0%"}</td>
                                  <td className="py-3 text-slate-500">{new Date(model.created).toLocaleDateString()}</td>
                                  <td className="py-3 text-right">
                                    {model.deploymentStatus !== "Approved" && (
                                      <button 
                                        onClick={() => rollbackDeployment(model.version)}
                                        className="text-xs text-[#00e5ff] hover:underline cursor-pointer"
                                      >
                                        Rollback
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: SEARCHABLE LOGS */}
                  {activeTab === "logs" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      <div className="glass-card rounded-2xl p-6 border border-white/5">
                        <h3 className="font-display font-semibold text-lg text-white mb-4">Centralized Service Logs Auditor</h3>
                        
                        <div className="flex flex-wrap gap-4 mb-4 items-center">
                          <select 
                            value={logsService}
                            onChange={(e) => setLogsService(e.target.value)}
                            className="bg-[#0e1422] border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                          >
                            <option value="">All Services</option>
                            <option value="Pipeline">Pipeline Orchestrator</option>
                            <option value="Validation">Lambda Validation</option>
                            <option value="Training">Training Jobs</option>
                            <option value="Deployment">Endpoint Deployments</option>
                          </select>

                          <div className="flex items-center gap-2 bg-[#0e1422] border border-white/10 rounded-lg px-3 py-2 flex-grow max-w-md">
                            <Search className="w-4 h-4 text-slate-500" />
                            <input 
                              type="text" 
                              placeholder="Search log strings..."
                              value={logsQuery}
                              onChange={(e) => setLogsQuery(e.target.value)}
                              className="bg-transparent border-none outline-none text-xs text-white w-full"
                            />
                          </div>
                        </div>

                        <div className="bg-[#090b10] border border-white/5 rounded-xl p-4 font-mono text-[10px] text-accent min-h-[350px] max-h-[500px] overflow-y-auto flex flex-col gap-2">
                          {logs.map((log, idx) => (
                            <div key={idx} className="flex gap-2">
                              <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                              <span className="text-white">[{log.service}]</span>
                              <span className="text-[#00e5ff]">{log.text}</span>
                            </div>
                          ))}
                          {logs.length === 0 && (
                            <div className="text-center text-slate-500 py-20">No matching logs found.</div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: API EXPLORER */}
                  {activeTab === "api" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="glass-card rounded-2xl p-6 flex flex-col justify-between border border-white/5">
                          <div>
                            <h3 className="font-display font-semibold text-lg text-white mb-2 font-display">Live API Testing Playground</h3>
                            <p className="text-xs text-slate-400 mb-4">Test prediction inputs dynamically generated from the active CSV dataset columns.</p>

                            <div className="flex flex-col gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-xs font-semibold text-slate-400">X-API-Key</label>
                                <input 
                                  type="text" 
                                  value={apiKey} 
                                  onChange={(e) => setApiKey(e.target.value)} 
                                  className="w-full bg-[#121622] border border-white/10 rounded-lg p-2.5 text-xs font-mono outline-none text-white focus:border-[#00e5ff]" 
                                />
                              </div>

                              <div className="border border-white/10 rounded-xl p-4 bg-[#121622] max-h-60 overflow-y-auto">
                                <div className="text-[10px] font-semibold text-slate-500 uppercase mb-3">Target Inputs (Y-Label excluded)</div>
                                <div className="grid grid-cols-1 gap-3">
                                  {activeDataset.columns.filter(col => col !== selectedTarget).map(col => (
                                    <div key={col} className="flex items-center justify-between text-xs gap-3">
                                      <label className="font-mono text-slate-400 truncate max-w-[140px]">{col}:</label>
                                      <input 
                                        type="text" 
                                        value={apiInputs[col] || "1.0"}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setApiInputs((prev: any) => ({ ...prev, [col]: val }));
                                        }}
                                        className="bg-[#090c12] border border-white/10 rounded px-2.5 py-1 text-white text-right w-28 outline-none focus:border-[#00e5ff]"
                                      />
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>

                          <button 
                            onClick={handleApiInvoke}
                            disabled={testingProgress}
                            className="w-full mt-4 bg-[#00e5ff] text-black py-3 rounded-xl font-bold hover:scale-101 transition shadow-lg btn-glow flex items-center justify-center gap-2 cursor-pointer font-display"
                          >
                            {testingProgress ? <Loader2 className="w-4 h-4 animate-spin" /> : "Invoke Real-Time Endpoint"} <Play className="w-3.5 h-3.5 fill-black" />
                          </button>
                        </div>

                        {/* Console logs */}
                        <div className="glass-card rounded-2xl p-6 flex flex-col h-[460px] border border-white/5">
                          <div className="flex justify-between items-center mb-3">
                            <h3 className="font-display font-semibold text-base text-white">Inference API Console Response</h3>
                            <button 
                              onClick={() => {
                                navigator.clipboard.writeText(apiLogs);
                                alert("Copied logs to clipboard.");
                              }}
                              className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-400 hover:text-white transition cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="flex-grow bg-[#090b10] border border-white/5 rounded-xl p-4 font-mono text-[10px] text-accent overflow-y-auto leading-normal">
                            {apiLogs === "" ? (
                              <div className="text-center text-slate-500 mt-20">Awaiting invocation trigger...</div>
                            ) : (
                              <pre className="whitespace-pre-wrap text-white">{apiLogs}</pre>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: MONITORING */}
                  {activeTab === "monitoring" && activeDataset && (
                    <div className="flex flex-col gap-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="glass-card rounded-2xl p-5 border border-white/5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-semibold text-slate-500 uppercase">Endpoint State</div>
                            <div className="text-base font-bold mt-0.5 text-white">InService</div>
                          </div>
                          <span className="w-3.5 h-3.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_var(--success)]"></span>
                        </div>
                        <div className="glass-card rounded-2xl p-5 border border-white/5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-semibold text-slate-500 uppercase">Data Stability Violation</div>
                            <div className="text-base font-bold mt-0.5 text-green-400">0 violations detected</div>
                          </div>
                          <CheckCircle2 className="w-5 h-5 text-green-400" />
                        </div>
                        <div className="glass-card rounded-2xl p-5 border border-white/5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-semibold text-slate-500 uppercase">Compute Node instance</div>
                            <div className="text-xs font-mono font-bold mt-1 text-white truncate">ml.t2.medium</div>
                          </div>
                          <Globe className="w-5 h-5 text-[#00e5ff]" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="glass-card rounded-2xl p-6 border border-white/5">
                          <h4 className="font-display font-semibold text-base mb-4 text-white">Endpoint Inference Latency (ms)</h4>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={monitoringData}>
                                <defs>
                                  <linearGradient id="colorLatency" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/>
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                                <YAxis stroke="var(--text-muted)" fontSize={11} />
                                <Tooltip contentStyle={{ background: '#0d1017', borderColor: 'var(--border)' }} />
                                <Area type="monotone" dataKey="latency" stroke="var(--accent)" fillOpacity={1} fill="url(#colorLatency)" name="Latency (ms)" />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        <div className="glass-card rounded-2xl p-6 border border-white/5">
                          <h4 className="font-display font-semibold text-base mb-4 text-white">Population Stability Index (Drift)</h4>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={monitoringData}>
                                <defs>
                                  <linearGradient id="colorDrift" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                                <YAxis stroke="var(--text-muted)" fontSize={11} />
                                <Tooltip contentStyle={{ background: '#0d1017', borderColor: 'var(--border)' }} />
                                <Area type="monotone" dataKey="drift" stroke="var(--primary)" fillOpacity={1} fill="url(#colorDrift)" name="Drift Index" />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: SETTINGS */}
                  {activeTab === "settings" && (
                    <div className="max-w-3xl mx-auto flex flex-col gap-6">
                      <div className="glass-card rounded-2xl p-6 border border-white/5">
                        <h3 className="font-display font-semibold text-lg text-white mb-4">Workspace Environment integrations</h3>
                        <div className="flex flex-col gap-4">
                          <div className="flex justify-between items-center p-3.5 bg-white/2 border border-white/5 rounded-xl">
                            <div>
                              <div className="text-xs font-bold text-white">Connected AWS Integration</div>
                              <div className="text-[10px] text-slate-500 mt-1">Endpoint config & telemetry linked to backend environments.</div>
                            </div>
                            <span className="text-[10px] bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded font-bold uppercase">SECURED</span>
                          </div>

                          <div className="flex justify-between items-center p-3.5 bg-white/2 border border-white/5 rounded-xl">
                            <div>
                              <div className="text-xs font-bold text-white">Connected GitHub Repository</div>
                              <div className="text-[10px] text-slate-500 mt-1">Repo bound: yeshrutha/SageFlow.git</div>
                            </div>
                            <span className="text-[10px] bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded font-bold uppercase">CONNECTED</span>
                          </div>
                        </div>
                      </div>

                      <div className="glass-card rounded-2xl p-6 border border-white/5">
                        <h3 className="font-display font-semibold text-lg text-white mb-4">Developer Session profile</h3>
                        <div className="flex flex-col gap-3 text-xs">
                          <div className="flex justify-between border-b border-white/5 pb-2">
                            <span className="text-slate-500">Name:</span>
                            <span className="text-white font-bold">{user?.name || "Demo Admin"}</span>
                          </div>
                          <div className="flex justify-between border-b border-white/5 pb-2">
                            <span className="text-slate-500">Email Address:</span>
                            <span className="text-white font-bold">{user?.email || "admin@sageflow.io"}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Session Status:</span>
                            <span className="text-green-400 font-bold">Authenticated</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                </>
              )}

            </div>
          </main>
        </div>
      )}

      {/* PERSISTENT AI COPILOT CHAT PANEL */}
      {screen === "dashboard" && (
        <div className="fixed bottom-6 left-6 z-40">
          <button 
            onClick={() => {
              const panel = document.getElementById("ai-copilot-chat-panel");
              if (panel) panel.classList.toggle("hidden");
            }}
            className="w-12 h-12 rounded-full bg-[#00e5ff] flex items-center justify-center text-black font-extrabold shadow-lg hover:scale-105 transition cursor-pointer"
            title="SageFlow AI Copilot"
          >
            <Terminal className="w-5 h-5 text-black" />
          </button>

          <div id="ai-copilot-chat-panel" className="hidden absolute bottom-16 left-0 w-80 bg-[#0d121f] border border-white/10 rounded-2xl shadow-2xl p-4 flex flex-col h-96 z-50">
            <div className="flex justify-between items-center mb-3 border-b border-white/5 pb-2">
              <h4 className="font-semibold text-xs text-[#00e5ff] flex items-center gap-1.5 font-display">
                <Sparkle className="w-4 h-4 animate-pulse text-[#00e5ff]" /> SageFlow AI Copilot
              </h4>
              <button 
                onClick={() => {
                  const panel = document.getElementById("ai-copilot-chat-panel");
                  if (panel) panel.classList.add("hidden");
                }}
                className="text-xs text-slate-500 hover:text-white"
              >
                Close
              </button>
            </div>

            {/* Messages body */}
            <div className="flex-grow overflow-y-auto flex flex-col gap-2 p-1 text-[10px]">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`p-2.5 rounded-lg max-w-[85%] leading-relaxed ${msg.sender === "pilot" ? "bg-white/5 text-slate-300 align-self-start mr-auto" : "bg-[#00e5ff]/10 text-white ml-auto text-right"}`}>
                  {msg.text}
                </div>
              ))}
              {isTyping && (
                <div className="text-slate-500 text-[10px] flex items-center gap-1 p-1">
                  <Loader2 className="w-3 h-3 animate-spin text-[#00e5ff]" /> Copilot is searching context...
                </div>
              )}
            </div>

            {/* Input form */}
            <form onSubmit={handleSendChat} className="mt-3 flex gap-2 border-t border-white/5 pt-2">
              <input 
                type="text" 
                placeholder="Ask Copilot about deployments..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                className="bg-[#080b11] border border-white/10 rounded-lg p-2 text-[10px] text-white flex-grow outline-none focus:border-[#00e5ff]"
              />
              <button type="submit" className="bg-[#00e5ff] text-black px-3 rounded-lg text-[10px] font-bold font-display hover:scale-102 transition">Send</button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
