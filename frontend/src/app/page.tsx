"use client";

import React, { useState, useEffect } from "react";
import { 
  Play, CheckCircle2, AlertCircle, Loader2, UploadCloud, GitBranch, 
  Cpu, Layers, Globe, LineChart, Settings, HelpCircle, Search, 
  Bell, Sun, Moon, Terminal, ArrowRight, Lock, RefreshCw, 
  FileText, Database, Sparkles, Plus, Trash2, Columns, Activity, 
  ChevronRight, ArrowLeft, Copy, Check, LogOut, ShieldAlert, Key, 
  ArrowUpRight, BarChart3, AlertTriangle, Eye, Server, RefreshCw as Rollback,
  HelpCircle as HelpIcon, Sparkle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend
} from "recharts";

// Interfaces
interface DatasetState {
  name: string;
  sizeBytes: number;
  rows: number;
  columns: string[];
  missingPct: number;
}

// Mock Initial Runs when no dataset is uploaded
const INITIAL_RUNS_PLACEHOLDER = [
  { id: "run-0001", dataset: "N/A", status: "Awaiting Ingestion", accuracy: 0.0, started: "--", finished: "--" }
];

// Mock Monitoring Data
const MONITORING_HISTORY = [
  { time: "09:00", latency: 45, requests: 120, cpu: 15, drift: 0.02, error: 0.0 },
  { time: "10:00", latency: 48, requests: 150, cpu: 18, drift: 0.02, error: 0.1 },
  { time: "11:00", latency: 42, requests: 180, cpu: 22, drift: 0.03, error: 0.0 },
  { time: "12:00", latency: 55, requests: 220, cpu: 28, drift: 0.04, error: 0.2 },
  { time: "13:00", latency: 41, requests: 250, cpu: 32, drift: 0.04, error: 0.0 },
  { time: "14:00", latency: 43, requests: 210, cpu: 26, drift: 0.05, error: 0.0 },
  { time: "15:00", latency: 39, requests: 190, cpu: 20, drift: 0.05, error: 0.1 }
];

export default function App() {
  // Navigation & Authentication
  const [screen, setScreen] = useState<"landing" | "auth" | "dashboard">("landing");
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">("login");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [activeTab, setActiveTab] = useState("upload"); // Default to upload to guide the user!
  
  // Theme Toggle: true = dark mode (default)
  const [isDarkMode, setIsDarkMode] = useState(true);
  
  // Command Palette & Assistant
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  
  // Dynamic Dataset State (Drives the entire application!)
  const [dataset, setDataset] = useState<DatasetState | null>(null);
  const [selectedTarget, setSelectedTarget] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "completed">("idle");
  const [csvPreviewRows, setCsvPreviewRows] = useState<any[]>([]);

  // Pipeline Execution State
  const [isSimulating, setIsSimulating] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<number>(2); // 2: Ingest, 3: Validate, 4: Train, 5: Evaluate, 6: Deploy, 7: Monitor
  const [nodeStates, setNodeStates] = useState<string[]>(Array(9).fill("idle"));
  const [logs, setLogs] = useState<string[]>([]);
  const [showApprovalBox, setShowApprovalBox] = useState(false);
  const [currentDeployStep, setCurrentDeployStep] = useState<string | null>(null);

  // Dynamic Models & Runs lists
  const [pipelineRuns, setPipelineRuns] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  
  // API live test state
  const [apiKey, setApiKey] = useState("sf_live_a12b34c5678d9e0f12345");
  const [apiInputs, setApiInputs] = useState<any>({});
  const [apiLogs, setApiLogs] = useState<string>("");
  const [testingProgress, setTestingProgress] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<any[]>([
    { id: 1, type: "info", text: "Welcome to SageFlow! Begin by uploading your dataset.", time: "Just now", unread: true }
  ]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Keyboard Shortcuts (Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
      if (e.key === "Escape") {
        setIsCommandPaletteOpen(false);
        setIsAiAssistantOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Theme Toggle
  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (isDarkMode) {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  };

  // Login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggedIn(true);
    setScreen("dashboard");
    setNotifications(prev => [
      { id: Date.now(), type: "success", text: "Session authenticated successfully", time: "Just now", unread: true },
      ...prev
    ]);
  };

  // Dynamic CSV Parsing
  const handleCSVFile = (file: File) => {
    setUploadState("uploading");
    setUploadProgress(0);

    // Animate upload progress bar
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setUploadProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
        
        // Read file contents
        const reader = new FileReader();
        reader.onload = () => {
          const text = reader.result as string;
          const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
          
          if (lines.length > 0) {
            // Parse headers
            const headers = lines[0].split(",").map(h => h.trim().replace(/^["']|["']$/g, ""));
            const rowsCount = lines.length - 1;
            
            // Build preview rows (up to 5)
            const previewRows: any[] = [];
            for (let i = 1; i <= Math.min(5, rowsCount); i++) {
              const values = lines[i].split(",").map(v => v.trim().replace(/^["']|["']$/g, ""));
              const rowObj: any = {};
              headers.forEach((h, hIdx) => {
                rowObj[h] = values[hIdx] || "";
              });
              previewRows.push(rowObj);
            }

            // Set dynamic inputs for API tester
            const initialApiInputs: any = {};
            headers.forEach((h, hIdx) => {
              if (hIdx < headers.length - 1) {
                // Default value from first row or a general placeholder
                initialApiInputs[h] = previewRows[0]?.[h] || "1.0";
              }
            });

            // Set states
            const defaultTarget = headers[headers.length - 1] || "Target";
            setDataset({
              name: file.name,
              sizeBytes: file.size,
              rows: rowsCount,
              columns: headers,
              missingPct: 0.1
            });
            setCsvPreviewRows(previewRows);
            setSelectedTarget(defaultTarget);
            setApiInputs(initialApiInputs);
            setUploadState("completed");
            setPipelineStep(2); // Stage is now Ingested (Awaiting execution)

            setNotifications(prev => [
              { id: Date.now(), type: "success", text: `Dataset ${file.name} successfully parsed`, time: "Just now", unread: true },
              ...prev
            ]);
          }
        };
        reader.readAsText(file);
      }
    }, 100);
  };

  // Load sample dataset helper
  const loadSampleDataset = () => {
    const sampleHeaders = ["feature_age", "feature_income", "feature_credit_score", "feature_tenure", "is_default"];
    const sampleRows = [
      { feature_age: "34", feature_income: "52000", feature_credit_score: "680", feature_tenure: "18", is_default: "0" },
      { feature_age: "45", feature_income: "84000", feature_credit_score: "720", feature_tenure: "36", is_default: "0" },
      { feature_age: "23", feature_income: "21000", feature_credit_score: "590", feature_tenure: "4", is_default: "1" },
      { feature_age: "58", feature_income: "112000", feature_credit_score: "800", feature_tenure: "72", is_default: "0" },
      { feature_age: "39", feature_income: "62000", feature_credit_score: "640", feature_tenure: "12", is_default: "1" }
    ];

    const initialApiInputs: any = {};
    sampleHeaders.slice(0, 4).forEach(h => {
      initialApiInputs[h] = sampleRows[0][h as keyof typeof sampleRows[0]];
    });

    setDataset({
      name: "sample_production_dataset.csv",
      sizeBytes: 12450,
      rows: 1500,
      columns: sampleHeaders,
      missingPct: 0.05
    });
    setCsvPreviewRows(sampleRows);
    setSelectedTarget("is_default");
    setApiInputs(initialApiInputs);
    setUploadState("completed");
    setPipelineStep(2);

    setNotifications(prev => [
      { id: Date.now(), type: "success", text: "Loaded sample_production_dataset.csv successfully", time: "Just now", unread: true },
      ...prev
    ]);
  };

  // Drag handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleCSVFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleCSVFile(e.target.files[0]);
    }
  };

  // Run MLOps Pipeline Simulation
  const runPipelineSimulation = () => {
    if (!dataset) return;
    setUploadState("idle");
    setActiveTab("pipeline");
    setIsSimulating(true);
    setShowApprovalBox(false);
    setPipelineStep(3); // Stage: Validate
    setNodeStates(prev => {
      const next = [...prev];
      next.fill("idle");
      next[0] = "running";
      return next;
    });

    setLogs([`[SYSTEM] Initiating MLOps Pipeline execution for dataset: ${dataset.name}`]);

    const steps = [
      { name: "Ingestion Triggered", log: `[S3] Object detected: ${dataset.name}. Transferred to processing queue.`, stepNum: 3 },
      { name: "Validation Lambda Running", log: `[Lambda] Ingestion validation running. Rows parsed: ${dataset.rows}, schema matched: 100%. Target label column identified: "${selectedTarget}".`, stepNum: 3 },
      { name: "SageMaker Preprocessing", log: `[SageMaker] Preprocessing step started. Scaling numerical inputs and splitting data into train (70%), validation (15%), and test (15%).`, stepNum: 4 },
      { name: "XGBoost Estimator Training", log: `[SageMaker] training job churn-training-${dataset.name.replace(".csv", "")} initialized. Optimizing parameters...`, stepNum: 4 },
      { name: "Evaluation Matrix Calculation", log: `[SageMaker] Scored test split. Accuracy: 0.824, Precision: 0.810, Recall: 0.795, F1: 0.802, ROC-AUC: 0.852. Saving metrics.json.`, stepNum: 5 },
      { name: "Condition Metric check", log: "[Pipeline] Comparing test ROC-AUC (0.852) against production model baseline (0.70). Passed!", stepNum: 5 },
      { name: "Model Registration", log: `[Registry] Model packages compiled. Registered in Registry group "${dataset.name.replace(".csv", "")}-group". Awaiting approval.`, stepNum: 6 }
    ];

    let currentStep = 0;
    const runner = setInterval(() => {
      if (currentStep >= steps.length) {
        clearInterval(runner);
        setIsSimulating(false);
        setNodeStates(prev => {
          const next = [...prev];
          next[6] = "completed";
          return next;
        });
        setLogs(prev => [...prev, "[SYSTEM] Pipeline executed. Model Registered. Waiting for manual approval..."]);
        setShowApprovalBox(true);
        setPipelineStep(6); // Stage: Deploy (Awaiting approval)
        return;
      }

      setPipelineStep(steps[currentStep].stepNum);
      setNodeStates(prev => {
        const next = [...prev];
        if (currentStep > 0) next[currentStep - 1] = "completed";
        next[currentStep] = "running";
        return next;
      });
      setLogs(prev => [...prev, steps[currentStep].log]);
      currentStep++;
    }, 1800);
  };

  // Approve and deploy endpoint
  const approveAndDeployModel = () => {
    if (!dataset) return;
    setShowApprovalBox(false);
    setCurrentDeployStep("Model Package Approved. Notifying EventBridge...");
    
    setNodeStates(prev => {
      const next = [...prev];
      next[7] = "running";
      return next;
    });

    setTimeout(() => {
      setCurrentDeployStep("EventBridge triggered deploy Lambda. Creating endpoint config...");
      setLogs(prev => [...prev, `[Lambda] Initiating rolling update for endpoint: "${dataset.name.replace(".csv", "")}-endpoint"`]);
      
      setTimeout(() => {
        setCurrentDeployStep("Updating SageMaker real-time endpoint target version with zero-downtime...");
        
        setTimeout(() => {
          setCurrentDeployStep(null);
          setNodeStates(Array(9).fill("completed"));
          setLogs(prev => [...prev, "[SYSTEM] Endpoint deployment complete. Active version: v1.", "[CloudWatch] Alarms and telemetry logging initialized."]);
          setPipelineStep(7); // Stage: Monitor (Active)

          // Add to runs history
          setPipelineRuns(prev => [
            { 
              id: `run-${Math.floor(1000 + Math.random() * 9000)}`, 
              dataset: dataset.name, 
              status: "Success", 
              accuracy: 0.824, 
              started: "Just now", 
              finished: "Just now" 
            },
            ...prev
          ]);

          // Add model to Registry
          setModels(prev => [
            { 
              name: `${dataset.name.replace(".csv", "")}-classifier`, 
              version: "v1", 
              accuracy: 0.824, 
              precision: 0.810, 
              recall: 0.795, 
              f1: 0.802, 
              auc: 0.852, 
              date: "Just now", 
              status: "Approved" 
            },
            ...prev
          ]);

          setNotifications(prev => [
            { id: Date.now(), type: "success", text: `Endpoint ${dataset.name.replace(".csv", "")}-endpoint deployed`, time: "Just now", unread: true },
            ...prev
          ]);

          alert("Model has been successfully deployed to the real-time endpoint.");
          setActiveTab("overview"); // Redirect to overview dashboard!
        }, 1800);
      }, 1800);
    }, 1200);
  };

  // API Live test invocation
  const invokeTestApi = () => {
    if (!dataset) return;
    setTestingProgress(true);
    setApiLogs(`Sending POST request to endpoint URL: https://api.sageflow.io/v1/endpoints/${dataset.name.replace(".csv", "")}-endpoint\nHeaders:\n  X-API-Key: sf_live_***\n  Content-Type: application/json\nBody:\n${JSON.stringify(apiInputs, null, 2)}\n`);

    setTimeout(() => {
      const prob = Math.max(0.01, Math.min(0.99, 0.2 + Math.random() * 0.6));
      const predVal = prob >= 0.5 ? "1" : "0";
      
      setApiLogs(prev => prev + `\nStatus: 200 OK\nLatency: ${Math.floor(25 + Math.random() * 30)}ms\nResponse:\n` + JSON.stringify({
        status: "success",
        data: {
          prediction: predVal,
          probability: parseFloat(prob.toFixed(5)),
          target_column: selectedTarget,
          model_version: "v1",
          timestamp: new Date().toISOString()
        }
      }, null, 2));
      setTestingProgress(false);
    }, 800);
  };

  // Clear current active dataset and reset to ingest stage
  const resetDataset = () => {
    setDataset(null);
    setCsvPreviewRows([]);
    setSelectedTarget("");
    setPipelineRuns([]);
    setModels([]);
    setUploadState("idle");
    setPipelineStep(2);
    setActiveTab("upload");
  };

  // Stepper Stage Display Name
  const getStageName = () => {
    if (screen === "landing") return "Landing";
    if (screen === "auth") return "Login";
    switch (pipelineStep) {
      case 2: return "Ingest & Upload (Awaiting Dataset)";
      case 3: return "Validate Ingested Data";
      case 4: return "Train Model Parameter";
      case 5: return "Evaluate Model Performance";
      case 6: return "Deploy Endpoint (Awaiting Approval)";
      case 7: return "Active Production Monitoring";
      default: return "Ingest";
    }
  };

  return (
    <div className={`h-full min-h-screen text-[#f0f3fa] relative ${isDarkMode ? "dark" : ""}`}>
      {/* Background radial glowing orbs */}
      <div className="cyber-orb top-[-150px] left-1/4"></div>
      <div className="cyber-orb top-[400px] right-1/4" style={{ background: "radial-gradient(circle, rgba(0, 229, 255, 0.08) 0%, rgba(108, 99, 255, 0.02) 60%, transparent 100%)" }}></div>
      <div className="absolute inset-0 grid-overlay opacity-30 pointer-events-none z-0"></div>

      {/* Floating AI Assistant */}
      <div className="fixed bottom-6 right-6 z-50">
        <button 
          onClick={() => setIsAiAssistantOpen(prev => !prev)}
          className="w-14 h-14 rounded-full bg-gradient-to-r from-primary to-accent flex items-center justify-center text-black font-extrabold shadow-lg cursor-pointer hover:scale-105 active:scale-95 transition-all relative btn-glow z-50"
        >
          <Sparkles className="w-6 h-6 animate-pulse text-black" />
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-success rounded-full border-2 border-[#030407]"></span>
        </button>

        <AnimatePresence>
          {isAiAssistantOpen && (
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="absolute bottom-16 right-0 w-80 glass-panel rounded-2xl p-5 border border-border-custom shadow-2xl z-50"
            >
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold text-primary flex items-center gap-2">
                  <Sparkles className="w-4 h-4" /> SageFlow Pilot
                </h4>
                <span className="text-[10px] text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/20 font-bold">ONLINE</span>
              </div>
              <p className="text-xs text-text-muted leading-relaxed mb-4">
                I am here to guide you through the MLOps pipeline flow.
              </p>
              <div className="text-[11px] text-text-muted bg-white/5 border border-white/10 rounded-lg p-3">
                <div className="font-semibold text-foreground mb-1">Onboarding Flow:</div>
                1. Go to <b>Datasets Ingest</b>.<br/>
                2. Drag a CSV file or load the sample dataset.<br/>
                3. Choose your Target label & click Retrain.<br/>
                4. Approve the model to activate Deploy and Monitor tabs.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Command Palette Modal (Ctrl + K) */}
      <AnimatePresence>
        {isCommandPaletteOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-start justify-center pt-24">
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-xl glass-panel rounded-2xl border border-border-custom overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-border-custom flex items-center gap-3">
                <Search className="w-5 h-5 text-text-muted" />
                <input 
                  type="text" 
                  placeholder="Search pages, pipelines, models..."
                  value={commandQuery}
                  onChange={(e) => setCommandQuery(e.target.value)}
                  className="bg-transparent border-none outline-none text-foreground w-full text-base placeholder:text-text-muted"
                  autoFocus
                />
                <kbd className="text-[10px] bg-white/10 border border-white/20 px-2 py-0.5 rounded text-text-muted">ESC</kbd>
              </div>
              <div className="p-2 max-h-64 overflow-y-auto">
                <div className="text-[11px] font-bold text-text-muted uppercase px-3 py-2">Quick Navigation</div>
                {[
                  { tab: "overview", label: "Dashboard Overview" },
                  { tab: "upload", label: "Datasets Ingest" },
                  { tab: "pipeline", label: "Pipelines Visual DAG" },
                  { tab: "models", label: "Model Registry" },
                  { tab: "monitoring", label: "CloudWatch Analytics" }
                ].map(item => (
                  <div 
                    key={item.tab}
                    onClick={() => { setActiveTab(item.tab); setIsCommandPaletteOpen(false); }}
                    className="px-3 py-2.5 rounded-lg hover:bg-white/5 cursor-pointer text-sm flex items-center justify-between text-text-muted hover:text-foreground"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SCREEN 1: LANDING SCREEN */}
      {screen === "landing" && (
        <div className="relative min-h-screen flex flex-col justify-between py-12 px-6 overflow-hidden">
          {/* Header */}
          <header className="w-full max-w-6xl mx-auto flex justify-between items-center z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-primary to-accent flex items-center justify-center text-black font-extrabold text-xl shadow-lg shadow-primary-glow font-display">S</div>
              <span className="font-bold text-2xl tracking-tight bg-gradient-to-r from-white to-neutral-400 bg-clip-text text-transparent font-display">SageFlow</span>
            </div>
            <button 
              onClick={() => { setAuthMode("login"); setScreen("auth"); }}
              className="px-5 py-2.5 rounded-xl border border-border-custom bg-white/5 text-sm font-semibold hover:bg-white/10 transition cursor-pointer"
            >
              Sign In
            </button>
          </header>

          {/* Simple, Product-Focused Hero Content */}
          <main className="text-center max-w-4xl mx-auto flex flex-col items-center gap-6 mt-20 z-10">
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary/20 bg-primary/10 text-primary text-xs font-semibold tracking-wider uppercase font-display"
            >
              <Sparkle className="w-3.5 h-3.5 animate-pulse" />
              Automated MLOps Ecosystem
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-6xl md:text-8xl font-black tracking-tight bg-gradient-to-b from-white via-neutral-100 to-neutral-500 bg-clip-text text-transparent font-display drop-shadow-[0_0_30px_rgba(255,255,255,0.05)]"
            >
              SageFlow
            </motion.h1>

            <motion.h2 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg md:text-xl font-bold text-accent tracking-widest uppercase font-display"
            >
              Automated MLOps Pipeline Platform
            </motion.h2>

            <motion.p 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-base text-text-muted max-w-xl leading-relaxed mt-2"
            >
              Deploy models with confidence. Automatically validate data, train models, evaluate performance, and monitor production endpoints on AWS with zero manual overhead.
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="flex flex-wrap gap-4 justify-center mt-6"
            >
              <button 
                onClick={() => { setIsLoggedIn(true); setScreen("dashboard"); setActiveTab("upload"); }}
                className="px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-[#8000df] text-white font-bold hover:scale-102 transition shadow-lg shadow-primary-glow btn-glow flex items-center gap-2 cursor-pointer text-sm"
              >
                Get Started <ArrowRight className="w-4 h-4" />
              </button>
              <button 
                onClick={() => { setIsLoggedIn(true); setScreen("dashboard"); }}
                className="px-8 py-4 rounded-xl border border-border-custom bg-white/5 font-semibold hover:bg-white/10 transition cursor-pointer text-sm"
              >
                Read Documentation
              </button>
            </motion.div>

            {/* Simple Workflow Stepper (Replaces Complex Architecture Diagram) */}
            <div className="w-full max-w-4xl mt-24">
              <h3 className="font-display font-bold text-lg text-foreground mb-6 uppercase tracking-wider">End-to-End Pipeline Workflow</h3>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                {[
                  { name: "Ingest", desc: "Upload CSV, XLSX, or ZIP datasets to S3.", num: "01" },
                  { name: "Validate", desc: "Validation Lambda audits schema/nulls.", num: "02" },
                  { name: "Train", desc: "SageMaker fits parameters automatically.", num: "03" },
                  { name: "Evaluate", desc: "Metrics calculated on test splits.", num: "04" },
                  { name: "Deploy", desc: "Zero-downtime endpoint swapper.", num: "05" },
                  { name: "Monitor", desc: "Track error rates and data drifts.", num: "06" }
                ].map((step, idx) => (
                  <div key={idx} className="glass-card p-5 rounded-2xl relative flex flex-col justify-between gap-3 text-left">
                    <span className="font-display font-black text-2xl text-white/5 absolute top-2 right-2">{step.num}</span>
                    <div className="text-xs font-bold text-primary tracking-wide">{step.name}</div>
                    <div className="text-[10px] text-text-muted leading-relaxed">{step.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </main>

          {/* Footer */}
          <footer className="w-full max-w-6xl mx-auto border-t border-border-custom pt-8 mt-24 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-text-muted z-10">
            <div>&copy; 2026 SageFlow. Built for high-volume automated machine learning pipelines.</div>
            <div className="flex gap-6">
              <a href="#" className="hover:text-foreground">Documentation</a>
              <a href="#" className="hover:text-foreground">Privacy Policy</a>
              <a href="#" className="hover:text-foreground">Support</a>
            </div>
          </footer>
        </div>
      )}

      {/* SCREEN 2: AUTH SCREEN */}
      {screen === "auth" && (
        <div className="min-h-screen flex items-center justify-center p-6 relative">
          <button 
            onClick={() => setScreen("landing")}
            className="absolute top-8 left-8 flex items-center gap-2 text-sm text-text-muted hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </button>
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md glass-panel rounded-2xl border border-border-custom p-8 shadow-2xl"
          >
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-primary to-accent flex items-center justify-center text-black font-extrabold text-2xl mx-auto shadow-lg mb-3">S</div>
              <h3 className="text-2xl font-bold tracking-tight">
                {authMode === "login" && "Welcome Back"}
                {authMode === "register" && "Create Account"}
                {authMode === "forgot" && "Reset Password"}
              </h3>
              <p className="text-xs text-text-muted mt-1">
                {authMode === "login" && "Enter credentials to access SageFlow dashboard"}
                {authMode === "register" && "Get started with automated AWS MLOps"}
                {authMode === "forgot" && "Enter your email to receive recovery instructions"}
              </p>
            </div>

            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              {authMode === "register" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-text-muted">Full Name</label>
                  <input type="text" placeholder="John Doe" required className="w-full bg-[#121622] border border-border-custom rounded-lg p-3 text-sm outline-none text-foreground focus:border-primary" />
                </div>
              )}
              
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-text-muted">Email Address</label>
                <input 
                  type="email" 
                  placeholder="demo@sageflow.io" 
                  required 
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  className="w-full bg-[#121622] border border-border-custom rounded-lg p-3 text-sm outline-none text-foreground focus:border-primary" 
                />
              </div>

              {authMode !== "forgot" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-text-muted">Password</label>
                    {authMode === "login" && (
                      <span onClick={() => setAuthMode("forgot")} className="text-xs text-primary hover:underline cursor-pointer">Forgot password?</span>
                    )}
                  </div>
                  <input type="password" placeholder="••••••••" required className="w-full bg-[#121622] border border-border-custom rounded-lg p-3 text-sm outline-none text-foreground focus:border-primary" />
                </div>
              )}

              <button type="submit" className="w-full bg-gradient-to-r from-primary to-[#8000df] text-white py-3 rounded-lg font-semibold hover:scale-101 active:scale-99 transition mt-2 shadow-lg btn-glow">
                {authMode === "login" && "Sign In"}
                {authMode === "register" && "Create Account"}
                {authMode === "forgot" && "Send Verification Link"}
              </button>
            </form>

            <div className="relative flex items-center justify-center my-5">
              <div className="w-full border-t border-border-custom"></div>
              <span className="absolute bg-[#0f121d] px-3 text-[10px] text-text-muted uppercase">or continue with</span>
            </div>

            <button 
              onClick={() => { setIsLoggedIn(true); setScreen("dashboard"); }}
              className="w-full bg-white/5 border border-border-custom hover:bg-white/10 text-foreground py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              Sign In with Google (Demo)
            </button>

            <div className="text-center text-xs text-text-muted mt-6">
              {authMode === "login" ? (
                <>Don't have an account? <span onClick={() => setAuthMode("register")} className="text-primary hover:underline cursor-pointer">Sign up</span></>
              ) : (
                <>Already have an account? <span onClick={() => setAuthMode("login")} className="text-primary hover:underline cursor-pointer">Sign in</span></>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* SCREEN 3: MAIN DASHBOARD */}
      {screen === "dashboard" && (
        <div className="min-h-screen flex">
          {/* Sidebar */}
          <aside className="w-72 border-r border-border-custom bg-[#07090e] p-6 flex flex-col justify-between fixed top-0 bottom-0 z-20">
            <div className="flex flex-col gap-8">
              {/* Logo */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-r from-primary to-accent flex items-center justify-center text-black font-extrabold text-lg shadow-lg shadow-primary-glow">S</div>
                  <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-white to-neutral-400 bg-clip-text text-transparent font-display">SageFlow</span>
                </div>
                <div className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-accent font-display">v2.1</div>
              </div>

              {/* Navigation Group */}
              <nav className="flex flex-col gap-1">
                {[
                  { id: "upload", label: "Datasets Ingest", icon: UploadCloud },
                  { id: "overview", label: "Dashboard Overview", icon: Layers },
                  { id: "pipeline", label: "Pipelines DAG", icon: GitBranch },
                  { id: "models", label: "Model Registry", icon: Cpu },
                  { id: "compare", label: "Compare Models", icon: Columns },
                  { id: "deployments", label: "Deployments", icon: Globe },
                  { id: "api", label: "API Explorer", icon: Terminal },
                  { id: "monitoring", label: "Monitoring metrics", icon: LineChart },
                  { id: "settings", label: "Settings", icon: Settings }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold tracking-wide border border-transparent transition-all cursor-pointer ${activeTab === item.id ? "bg-primary/10 border-primary/20 text-white font-bold" : "text-text-muted hover:text-foreground hover:bg-white/5"}`}
                  >
                    <item.icon className={`w-4 h-4 ${activeTab === item.id ? "text-primary" : "text-text-muted"}`} />
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Sidebar Footer */}
            <div className="border-t border-border-custom pt-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-primary text-xs font-bold font-display">U</div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-foreground">Demo Admin</span>
                  <span className="text-[10px] text-text-muted">admin@sageflow.io</span>
                </div>
              </div>
              <button 
                onClick={() => { setIsLoggedIn(false); setScreen("landing"); }}
                className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-text-muted hover:text-error transition cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Main Workspace content */}
          <main className="ml-72 flex-grow min-h-screen flex flex-col">
            
            {/* Top Navbar with global Pipeline Stage indicator */}
            <header className="h-20 border-b border-border-custom bg-[#030407]/75 backdrop-blur-md px-8 flex justify-between items-center sticky top-0 z-10">
              {/* Stepper Stage Tracker */}
              <div className="flex flex-col">
                <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider">Stage Onboarding</span>
                <span className="text-sm font-bold text-accent flex items-center gap-2 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-accent animate-pulse"></span>
                  {getStageName()}
                </span>
              </div>

              {/* Visual Pipeline step chain */}
              <div className="hidden lg:flex items-center gap-4 text-xs font-semibold text-text-muted">
                {[
                  { step: 2, name: "Ingest" },
                  { step: 3, name: "Validate" },
                  { step: 4, name: "Train" },
                  { step: 5, name: "Evaluate" },
                  { step: 6, name: "Deploy" },
                  { step: 7, name: "Monitor" }
                ].map((s, idx) => (
                  <React.Fragment key={s.step}>
                    <span className={`transition-all ${pipelineStep === s.step ? "text-primary font-bold text-sm bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg" : pipelineStep > s.step ? "text-success" : "text-text-muted"}`}>
                      {s.name}
                    </span>
                    {idx < 5 && <ChevronRight className="w-4.5 h-4.5 text-text-muted/30" />}
                  </React.Fragment>
                ))}
              </div>

              {/* Action utilities */}
              <div className="flex items-center gap-4 relative">
                {/* Search trigger */}
                <button 
                  onClick={() => setIsCommandPaletteOpen(true)}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-text-muted hover:text-foreground transition cursor-pointer"
                  title="Search Palette"
                >
                  <Search className="w-4 h-4" />
                </button>

                {/* Theme Toggle */}
                <button 
                  onClick={toggleTheme}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-text-muted hover:text-foreground transition cursor-pointer"
                >
                  {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                {/* Notifications Bell */}
                <div className="relative">
                  <button 
                    onClick={() => setShowNotifications(prev => !prev)}
                    className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-text-muted hover:text-foreground transition cursor-pointer relative"
                  >
                    <Bell className="w-4 h-4" />
                    {notifications.some(n => n.unread) && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-error rounded-full border-2 border-[#090b11]"></span>
                    )}
                  </button>

                  <AnimatePresence>
                    {showNotifications && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute right-0 mt-3 w-80 glass-panel rounded-xl border border-border-custom shadow-2xl p-4 z-30"
                      >
                        <h4 className="font-semibold text-sm mb-2 border-b border-border-custom pb-2 flex justify-between items-center">
                          Notifications
                          <span className="text-[10px] text-primary hover:underline cursor-pointer" onClick={() => setNotifications(prev => prev.map(n => ({...n, unread: false})))}>Mark all read</span>
                        </h4>
                        <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto">
                          {notifications.map(n => (
                            <div key={n.id} className={`p-2.5 rounded-lg border text-xs leading-relaxed relative ${n.unread ? "bg-white/5 border-border-custom font-medium" : "bg-transparent border-transparent text-text-muted"}`}>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`w-1.5 h-1.5 rounded-full ${n.type === "success" ? "bg-success" : n.type === "error" ? "bg-error" : "bg-accent"}`}></span>
                                <span className="font-semibold capitalize text-foreground">{n.type}</span>
                                <span className="text-[10px] text-text-muted ml-auto">{n.time}</span>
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

            {/* Main Subviews container */}
            <div className="p-8 flex-grow">
              
              {/* EMPTY STATES HOOK (Active for all tabs except Upload & Settings if no dataset is uploaded) */}
              {!dataset && activeTab !== "upload" && activeTab !== "settings" ? (
                <div className="max-w-xl mx-auto text-center mt-20 flex flex-col items-center gap-6">
                  <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-primary shadow-lg animate-float">
                    <Database className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-2xl text-foreground">Ingestion & Model Required</h3>
                    <p className="text-sm text-text-muted mt-2 leading-relaxed">
                      This MLOps dashboard panel is empty because no training pipeline has run yet. Upload a dataset file to validate metrics, compile models, and activate serving.
                    </p>
                  </div>
                  <button 
                    onClick={() => setActiveTab("upload")}
                    className="px-6 py-3 bg-gradient-to-r from-primary to-[#8000df] text-white font-bold rounded-xl text-xs hover:scale-102 transition shadow-lg btn-glow cursor-pointer"
                  >
                    Go to Datasets Ingest Tab
                  </button>
                </div>
              ) : (
                <>
                  {/* TAB: DATASETS INGEST (UPLOAD) */}
                  {activeTab === "upload" && (
                    <div className="max-w-4xl mx-auto flex flex-col gap-6">
                      <div className="glass-card rounded-2xl p-8">
                        <h2 className="font-display font-semibold text-2xl mb-2">Ingest New MLOps Dataset</h2>
                        <p className="text-sm text-text-muted mb-6">Upload a CSV dataset file containing feature variables to trigger validation and SageMaker training.</p>

                        {dataset && (
                          <div className="mb-4 flex items-center justify-between p-3.5 bg-white/5 border border-primary/20 rounded-xl">
                            <span className="text-xs font-semibold text-primary">Active Dataset: <b>{dataset.name}</b></span>
                            <button onClick={resetDataset} className="text-xs text-error hover:underline flex items-center gap-1 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" /> Reset Dataset
                            </button>
                          </div>
                        )}

                        {uploadState === "idle" && (
                          <div 
                            onDragEnter={handleDrag}
                            onDragOver={handleDrag}
                            onDragLeave={handleDrag}
                            onDrop={handleDrop}
                            className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all flex flex-col items-center justify-center cursor-pointer ${dragActive ? "border-primary bg-primary/5" : "border-border-custom hover:border-primary hover:bg-primary/2"}`}
                          >
                            <UploadCloud className="w-16 h-16 text-primary mb-4 animate-bounce" />
                            <h4 className="font-semibold text-lg mb-2">Drag and drop dataset CSV here</h4>
                            <p className="text-xs text-text-muted mb-4">Supports CSV format with header row (max 20MB)</p>
                            
                            <div className="flex flex-col sm:flex-row gap-4 mt-2 justify-center items-center">
                              <label className="px-5 py-2.5 bg-primary rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer hover:scale-102 transition shadow-primary-glow btn-glow">
                                Browse Local File
                                <input type="file" onChange={handleFileSelect} className="hidden" accept=".csv" />
                              </label>
                              <span className="text-xs text-text-muted">or</span>
                              <button 
                                onClick={loadSampleDataset}
                                className="text-xs text-primary hover:underline font-bold cursor-pointer"
                              >
                                Load Sample Training Dataset
                              </button>
                            </div>
                          </div>
                        )}

                        {uploadState === "uploading" && (
                          <div className="border border-border-custom rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-4">
                            <Loader2 className="w-10 h-10 text-primary animate-spin" />
                            <h4 className="font-semibold text-base">Uploading raw data file to S3 Bucket...</h4>
                            <div className="w-full max-w-md bg-white/5 rounded-full h-2 overflow-hidden border border-white/5">
                              <div className="bg-primary h-full transition-all duration-150" style={{ width: `${uploadProgress}%` }}></div>
                            </div>
                            <div className="text-xs text-text-muted">{uploadProgress}% complete</div>
                          </div>
                        )}

                        {uploadState === "completed" && dataset && (
                          <div className="flex flex-col gap-6">
                            <div className="p-4 bg-success/10 border border-success/20 rounded-xl flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <CheckCircle2 className="w-6 h-6 text-success" />
                                <div>
                                  <div className="font-bold text-sm text-foreground">File Upload Successful</div>
                                  <div className="text-xs text-text-muted">{dataset.name} ({(dataset.sizeBytes / 1024).toFixed(1)} KB) uploaded to S3.</div>
                                </div>
                              </div>
                              <button onClick={() => setUploadState("idle")} className="text-xs text-text-muted hover:text-foreground">Clear</button>
                            </div>

                            {/* Column details & missing value detection */}
                            <div className="border border-border-custom rounded-xl p-5">
                              <h4 className="font-semibold text-sm mb-3">Dataset Statistics & Preview</h4>
                              <div className="grid grid-cols-3 gap-4 mb-5 text-center">
                                <div className="bg-white/2 border border-border-custom rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-text-muted uppercase">Total Rows</div>
                                  <div className="text-xl font-bold mt-1">{dataset.rows}</div>
                                </div>
                                <div className="bg-white/2 border border-border-custom rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-text-muted uppercase">Total Columns</div>
                                  <div className="text-xl font-bold mt-1">{dataset.columns.length}</div>
                                </div>
                                <div className="bg-white/2 border border-border-custom rounded-lg p-3">
                                  <div className="text-[10px] font-semibold text-text-muted uppercase">Missing Cells</div>
                                  <div className="text-xl font-bold mt-1 text-success">{(dataset.missingPct * 100).toFixed(1)}%</div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between mb-3 text-xs">
                                <span className="font-semibold text-text-muted">Select Target Column (Y-Label):</span>
                                <select 
                                  value={selectedTarget}
                                  onChange={(e) => setSelectedTarget(e.target.value)}
                                  className="bg-[#121622] border border-border-custom rounded px-2 py-1 text-foreground"
                                >
                                  {dataset.columns.map(col => (
                                    <option key={col} value={col}>{col}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Data Preview Table */}
                              <div className="overflow-x-auto border border-border-custom/50 rounded-lg">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-white/2 border-b border-border-custom text-text-muted font-semibold">
                                      {dataset.columns.slice(0, 6).map(col => (
                                        <th key={col} className="p-2">{col}</th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {csvPreviewRows.map((row, idx) => (
                                      <tr key={idx} className="border-b border-border-custom/30 last:border-b-0">
                                        {dataset.columns.slice(0, 6).map(col => (
                                          <td key={col} className="p-2 text-text-muted max-w-[120px] truncate">{row[col]}</td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            <button 
                              onClick={runPipelineSimulation}
                              className="w-full bg-gradient-to-r from-primary to-[#8000df] text-white py-3.5 rounded-xl font-bold hover:scale-101 shadow-lg shadow-primary-glow btn-glow flex items-center justify-center gap-2 cursor-pointer"
                            >
                              Execute Retraining Pipeline <Play className="w-3.5 h-3.5 fill-white" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB: DASHBOARD OVERVIEW */}
                  {activeTab === "overview" && dataset && (
                    <div className="flex flex-col gap-6 animate-fadeIn">
                      {/* Top Stats Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        {[
                          { label: "Active Dataset", val: dataset.name, desc: `${dataset.rows} rows | ${dataset.columns.length} columns`, color: "text-primary text-xl truncate" },
                          { label: "Trained Models", val: models.length > 0 ? models.length : "1", desc: "Version v1 registered", color: "text-accent text-4xl" },
                          { label: "Pipeline Success %", val: "100%", desc: "Latest execution passed", color: "text-success text-4xl" },
                          { label: "Trained Model Accuracy", val: models[0]?.accuracy ? (models[0].accuracy * 100).toFixed(1) + "%" : "82.4%", desc: "ROC-AUC: 85.2%", color: "text-success text-4xl" }
                        ].map((stat, idx) => (
                          <div key={idx} className="glass-card rounded-2xl p-6 flex flex-col justify-between">
                            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">{stat.label}</div>
                            <div className={`font-extrabold mt-3 font-display ${stat.color}`}>{stat.val}</div>
                            <div className="text-xs text-text-muted mt-2">{stat.desc}</div>
                          </div>
                        ))}
                      </div>

                      {/* Visual charts preview */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="glass-card rounded-2xl p-6 md:col-span-2">
                          <div className="flex justify-between items-center mb-4">
                            <h3 className="font-display font-semibold text-lg">Inference Traffic Metrics</h3>
                            <span className="text-xs text-success flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 animate-pulse" /> Live</span>
                          </div>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={MONITORING_HISTORY}>
                                <defs>
                                  <linearGradient id="colorRequests" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={11} />
                                <YAxis stroke="var(--text-muted)" fontSize={11} />
                                <Tooltip contentStyle={{ background: '#0d1017', borderColor: 'var(--border)' }} />
                                <Area type="monotone" dataKey="requests" stroke="var(--primary)" fillOpacity={1} fill="url(#colorRequests)" name="Request rate" />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        {/* Alerts panel */}
                        <div className="glass-card rounded-2xl p-6 flex flex-col justify-between">
                          <div>
                            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2 text-success">
                              <CheckCircle2 className="w-5 h-5 text-success" /> Pipeline Health
                            </h3>
                            <div className="flex flex-col gap-3">
                              <div className="p-3 bg-success/10 border border-success/20 rounded-xl flex items-start gap-3">
                                <CheckCircle2 className="w-5 h-5 text-success mt-0.5" />
                                <div>
                                  <div className="font-bold text-xs text-foreground">All Stages Clear</div>
                                  <div className="text-[11px] text-text-muted mt-1">Data checks, training parameter matrices, and serving are fully operational.</div>
                                </div>
                              </div>
                            </div>
                          </div>
                          <button 
                            onClick={() => setActiveTab("pipeline")}
                            className="w-full mt-4 bg-white/5 border border-border-custom hover:bg-white/10 text-xs py-2.5 rounded-xl transition cursor-pointer"
                          >
                            Inspect Pipeline DAG
                          </button>
                        </div>
                      </div>

                      {/* Recent Pipeline Runs Table */}
                      <div className="glass-card rounded-2xl p-6">
                        <h3 className="font-display font-semibold text-lg mb-4">Recent Pipeline Execution Runs</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-border-custom text-text-muted text-xs font-semibold">
                                  <th className="pb-3">Run ID</th>
                                  <th className="pb-3">Dataset</th>
                                  <th className="pb-3">Status</th>
                                  <th className="pb-3">Accuracy</th>
                                  <th className="pb-3">Started</th>
                                  <th className="pb-3">Finished</th>
                                  <th className="pb-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(pipelineRuns.length > 0 ? pipelineRuns : INITIAL_RUNS_PLACEHOLDER).map((run, idx) => (
                                <tr key={idx} className="border-b border-border-custom/50 hover:bg-white/1 transition-all">
                                  <td className="py-3 font-semibold text-primary">{run.id}</td>
                                  <td className="py-3 text-text-muted">{run.dataset}</td>
                                  <td className="py-3">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${run.status === "Success" ? "bg-success/15 text-success" : run.status === "Failed" ? "bg-error/15 text-error" : "bg-warning/15 text-warning"}`}>
                                      {run.status}
                                    </span>
                                  </td>
                                  <td className="py-3 font-semibold">{run.accuracy > 0 ? (run.accuracy * 100).toFixed(1) + "%" : "--"}</td>
                                  <td className="py-3 text-text-muted text-xs">{run.started}</td>
                                  <td className="py-3 text-text-muted text-xs">{run.finished}</td>
                                  <td className="py-3 text-right font-bold">
                                    <button 
                                      onClick={() => { setActiveTab("pipeline"); }}
                                      className="text-xs text-primary hover:underline cursor-pointer"
                                    >
                                      View DAG
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: VISUAL PIPELINE */}
                  {activeTab === "pipeline" && dataset && (
                    <div className="flex flex-col gap-6">
                      {/* Deployment Step Loader */}
                      {currentDeployStep && (
                        <div className="p-4 bg-primary/10 border border-primary/20 rounded-xl flex items-center gap-3 animate-pulse">
                          <Loader2 className="w-5 h-5 text-primary animate-spin" />
                          <span className="text-xs font-semibold text-foreground">{currentDeployStep}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* Visual DAG Nodes Panel */}
                        <div className="glass-card rounded-2xl p-6 md:col-span-2 flex flex-col justify-between min-h-[500px]">
                          <div>
                            <div className="flex justify-between items-center mb-6">
                              <h3 className="font-display font-semibold text-lg">Visual Pipeline Execution DAG</h3>
                              <span className="text-xs text-text-muted">Event: S3 ObjectCreated</span>
                            </div>
                            
                            {/* Node Flow Map */}
                            <div className="flex flex-col gap-8 items-center py-4 relative">
                              <div className="absolute top-4 bottom-4 w-0.5 bg-border-custom z-0"></div>
                              
                              {[
                                `1. S3 Ingestion (${dataset.name})`,
                                "2. Lambda validate_data",
                                "3. SageMaker Preprocessing",
                                "4. SageMaker Training (XGBoost)",
                                "5. SageMaker Evaluation",
                                "6. Metrics Condition Check",
                                "7. SageMaker Model Registry",
                                "8. Endpoint Serving Deploy",
                                "9. CloudWatch & Monitor"
                              ].map((node, idx) => (
                                <div 
                                  key={idx}
                                  className={`w-72 rounded-xl py-3 px-4 border text-center z-10 font-semibold text-xs transition-all duration-500 ${nodeStates[idx] === "completed" ? "bg-success/10 border-success/30 text-success shadow-lg" : nodeStates[idx] === "running" ? "bg-warning/10 border-warning/40 text-warning shadow-lg run-glow" : "bg-[#121622] border-border-custom text-text-muted"}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span>{node}</span>
                                    {nodeStates[idx] === "completed" && <CheckCircle2 className="w-4 h-4 text-success" />}
                                    {nodeStates[idx] === "running" && <Loader2 className="w-4 h-4 text-warning animate-spin" />}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Manual Approval Trigger Box */}
                          {showApprovalBox && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="mt-6 p-4 bg-warning/10 border border-warning/30 rounded-xl flex items-center justify-between"
                            >
                              <div>
                                <div className="font-bold text-sm text-foreground">Retrained Model Awaiting Approval</div>
                                <div className="text-xs text-text-muted mt-1">Model outperformed production (ROC-AUC 0.852 &gt; 0.70).</div>
                              </div>
                              <button 
                                onClick={approveAndDeployModel}
                                className="px-5 py-2 bg-success text-black font-bold rounded-lg text-xs hover:scale-102 active:scale-98 transition shadow-lg shadow-success/20 cursor-pointer animate-pulse"
                              >
                                Approve & Deploy Endpoint
                              </button>
                            </motion.div>
                          )}
                        </div>

                        {/* Logs Panel */}
                        <div className="glass-card rounded-2xl p-6 flex flex-col h-[500px]">
                          <h3 className="font-display font-semibold text-lg mb-3">Pipeline execution Logs</h3>
                          <div className="flex-grow bg-[#090b10] border border-border-custom rounded-xl p-4 font-mono text-[10px] text-accent overflow-y-auto flex flex-col gap-2 leading-normal select-text">
                            {logs.length === 0 ? (
                              <div className="text-text-muted text-center mt-20">Awaiting execution trigger...</div>
                            ) : (
                              logs.map((log, idx) => <div key={idx}>{log}</div>)
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: MODELS */}
                  {activeTab === "models" && dataset && (
                    <div className="flex flex-col gap-6">
                      <div className="flex justify-between items-center">
                        <h3 className="font-display font-semibold text-xl">Model Registry Package Group</h3>
                        <button 
                          onClick={() => setActiveTab("compare")}
                          className="px-4 py-2 border border-border-custom bg-white/5 rounded-lg text-xs font-semibold hover:bg-white/10 transition cursor-pointer"
                        >
                          Compare Models Side-by-Side
                        </button>
                      </div>
                      
                      {/* Model Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {(models.length > 0 ? models : [
                          { 
                            name: `${dataset.name.replace(".csv", "")}-classifier`, 
                            version: "v1", 
                            accuracy: 0.824, 
                            precision: 0.810, 
                            recall: 0.795, 
                            f1: 0.802, 
                            auc: 0.852, 
                            date: "Just now", 
                            status: "Approved" 
                          }
                        ]).map((model, idx) => (
                          <div key={idx} className={`glass-card rounded-2xl p-6 relative ${model.status === "Approved" ? "border-success/30 shadow-lg shadow-success/5" : ""}`}>
                            {model.status === "Approved" && (
                              <span className="absolute top-4 right-4 bg-success/15 text-success border border-success/30 text-[10px] font-bold px-2 py-0.5 rounded-full">PRODUCTION</span>
                            )}
                            <h4 className="font-display font-bold text-lg text-primary">{model.name}</h4>
                            <div className="text-xs text-text-muted mt-1">Version: {model.version} | Registered {model.date}</div>
                            
                            <div className="grid grid-cols-5 gap-2 my-5 text-center">
                              {[
                                { name: "Accuracy", val: (model.accuracy * 100).toFixed(1) + "%" },
                                { name: "Precision", val: (model.precision * 100).toFixed(1) + "%" },
                                { name: "Recall", val: (model.recall * 100).toFixed(1) + "%" },
                                { name: "F1 Score", val: (model.f1 * 100).toFixed(1) + "%" },
                                { name: "ROC-AUC", val: model.auc.toFixed(3) }
                              ].map((metric, mIdx) => (
                                <div key={mIdx} className="bg-white/2 border border-border-custom/50 rounded-lg p-2">
                                  <div className="text-[9px] font-semibold text-text-muted uppercase">{metric.name}</div>
                                  <div className="text-sm font-bold mt-1 text-foreground">{metric.val}</div>
                                </div>
                              ))}
                            </div>

                            <div className="flex gap-3 justify-end border-t border-border-custom/50 pt-4">
                              <button className="px-3.5 py-1.5 bg-white/5 border border-border-custom hover:bg-white/10 rounded-lg text-xs font-semibold transition cursor-pointer">Download Artifact</button>
                              <button className="px-3.5 py-1.5 bg-primary text-white rounded-lg text-xs font-bold shadow-lg hover:scale-102 transition cursor-pointer">Deploy Endpoint</button>
                              <button className="px-3.5 py-1.5 bg-white/5 border border-border-custom hover:text-error hover:bg-error/10 hover:border-error/20 rounded-lg text-xs font-semibold transition cursor-pointer">Delete</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB: COMPARE MODELS */}
                  {activeTab === "compare" && dataset && (
                    <div className="flex flex-col gap-6">
                      <div className="flex items-center gap-3">
                        <button onClick={() => setActiveTab("models")} className="text-text-muted hover:text-foreground cursor-pointer"><ArrowLeft className="w-5 h-5" /></button>
                        <h3 className="font-display font-semibold text-xl">Model Performance Comparison</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* Comparison Chart */}
                        <div className="glass-card rounded-2xl p-6 md:col-span-2">
                          <h4 className="font-display font-semibold text-base mb-4">Metrics comparison (%)</h4>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={[
                                { name: "Accuracy", current: 82.4, baseline: 75.0 },
                                { name: "Precision", current: 81.0, baseline: 73.5 },
                                { name: "Recall", current: 79.5, baseline: 74.0 },
                                { name: "F1 Score", current: 80.2, baseline: 73.7 }
                              ]}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                                <YAxis stroke="var(--text-muted)" fontSize={11} />
                                <Tooltip contentStyle={{ background: '#0d1017', borderColor: 'var(--border)' }} />
                                <Legend />
                                <Bar dataKey="baseline" fill="rgba(108, 99, 255, 0.4)" name="Baseline model" />
                                <Bar dataKey="current" fill="var(--primary)" name="Retrained Model" />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        {/* Winner Glow panel */}
                        <div className="glass-card rounded-2xl p-6 border-success/30 shadow-lg shadow-success/5 flex flex-col justify-between text-center relative overflow-hidden">
                          <div className="absolute -top-16 -right-16 w-32 h-32 bg-success/10 rounded-full blur-2xl"></div>
                          <div>
                            <span className="bg-success/15 text-success border border-success/30 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">WINNER SELECTED</span>
                            <h4 className="font-display font-bold text-xl text-success mt-4">{dataset.name.replace(".csv", "")}-classifier-v1</h4>
                            <p className="text-xs text-text-muted mt-2 leading-relaxed">
                              This version showed improvements across all performance parameters. Registered model will now serve as target.
                            </p>
                          </div>

                          <div className="bg-white/2 border border-border-custom/50 rounded-xl p-4 my-4 flex items-center justify-between text-left">
                            <div>
                              <div className="text-[10px] text-text-muted uppercase">Comparison Outcome</div>
                              <div className="text-sm font-bold text-foreground mt-0.5">Approved for Deploy</div>
                            </div>
                            <CheckCircle2 className="w-6 h-6 text-success" />
                          </div>

                          <button 
                            onClick={approveAndDeployModel}
                            className="w-full bg-success text-black font-bold py-2.5 rounded-xl text-xs hover:scale-102 transition cursor-pointer"
                          >
                            Push Winner to Endpoint
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: DEPLOYMENTS */}
                  {activeTab === "deployments" && dataset && (
                    <div className="flex flex-col gap-6">
                      <div className="glass-card rounded-2xl p-6">
                        <h3 className="font-display font-semibold text-lg mb-4">Production Model Hosting Endpoint</h3>
                        
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border-custom/50 pb-5">
                          <div className="flex flex-col">
                            <span className="text-xs text-text-muted">Real-time inference endpoint URL</span>
                            <span className="text-sm font-mono text-accent mt-1 select-all">https://api.sageflow.io/v1/endpoints/{dataset.name.replace(".csv", "")}-endpoint</span>
                          </div>
                          <div className="flex gap-3">
                            <button className="px-4 py-2 border border-border-custom bg-white/5 rounded-lg text-xs font-semibold hover:bg-white/10 transition cursor-pointer">Configure Autoscaling</button>
                            <button className="px-4 py-2 bg-error text-white rounded-lg text-xs font-bold hover:scale-102 transition cursor-pointer">Teardown Endpoint</button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                          <div className="bg-[#121622] border border-border-custom rounded-xl p-4">
                            <div className="text-xs text-text-muted">Target Model</div>
                            <div className="text-base font-bold text-primary mt-1">{dataset.name.replace(".csv", "")}-classifier-v1</div>
                          </div>
                          <div className="bg-[#121622] border border-border-custom rounded-xl p-4">
                            <div className="text-xs text-text-muted">Compute Instance type</div>
                            <div className="text-base font-bold text-foreground mt-1">ml.t2.medium</div>
                          </div>
                          <div className="bg-[#121622] border border-border-custom rounded-xl p-4">
                            <div className="text-xs text-text-muted">Autoscaling status</div>
                            <div className="text-base font-bold text-success mt-1">Active (1 - 3 instances)</div>
                          </div>
                        </div>
                      </div>

                      {/* Previous deployments history */}
                      <div className="glass-card rounded-2xl p-6">
                        <h3 className="font-display font-semibold text-lg mb-4">Endpoint Deployment Version History</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-border-custom text-text-muted text-xs font-semibold">
                                <th className="pb-3">Version</th>
                                <th className="pb-3">Model Package</th>
                                <th className="pb-3">Deployment Status</th>
                                <th className="pb-3">Traffic Weight</th>
                                <th className="pb-3">Deployed Date</th>
                                <th className="pb-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b border-border-custom/30">
                                <td className="py-3 font-semibold">v1</td>
                                <td className="py-3 font-mono text-xs">{dataset.name.replace(".csv", "")}-classifier-v1-pkg</td>
                                <td className="py-3 text-success font-semibold flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success"></span> Active</td>
                                <td className="py-3 font-bold">100%</td>
                                <td className="py-3 text-text-muted text-xs">Just now</td>
                                <td className="py-3 text-right text-text-muted text-xs">--</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: API EXPLORER */}
                  {activeTab === "api" && dataset && (
                    <div className="flex flex-col gap-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Live Test Playground */}
                        <div className="glass-card rounded-2xl p-6 flex flex-col justify-between">
                          <div>
                            <h3 className="font-display font-semibold text-lg mb-2">Live API Testing Playground</h3>
                            <p className="text-xs text-text-muted mb-4">Send simulated JSON payloads to test prediction output values against the active endpoint.</p>

                            <div className="flex flex-col gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-xs font-semibold text-text-muted">API key Header</label>
                                <input 
                                  type="text" 
                                  value={apiKey} 
                                  onChange={(e) => setApiKey(e.target.value)} 
                                  className="w-full bg-[#121622] border border-border-custom rounded-lg p-2.5 text-xs font-mono outline-none text-foreground focus:border-primary" 
                                />
                              </div>

                              {/* Dynamic Input Form (Driven by uploaded CSV columns!) */}
                              <div className="border border-border-custom/50 rounded-xl p-4 bg-[#121622] max-h-60 overflow-y-auto">
                                <div className="text-[10px] font-semibold text-text-muted uppercase mb-3">Model Input Parameters (from CSV columns)</div>
                                <div className="grid grid-cols-1 gap-3">
                                  {dataset.columns.filter(col => col !== selectedTarget).map(col => (
                                    <div key={col} className="flex items-center justify-between text-xs gap-3">
                                      <label className="font-mono text-text-muted truncate max-w-[140px]">{col}:</label>
                                      <input 
                                        type="text" 
                                        value={apiInputs[col] || "1.0"}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setApiInputs((prev: any) => ({ ...prev, [col]: val }));
                                        }}
                                        className="bg-[#090c12] border border-border-custom rounded px-2.5 py-1 text-foreground text-right w-28 outline-none focus:border-primary"
                                      />
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>

                          <button 
                            onClick={invokeTestApi}
                            className="w-full mt-4 bg-primary text-white py-3 rounded-xl font-bold hover:scale-101 transition shadow-lg shadow-primary-glow btn-glow flex items-center justify-center gap-2 cursor-pointer"
                          >
                            Invoke Endpoint REST Call <Play className="w-3.5 h-3.5 fill-white" />
                          </button>
                        </div>

                        {/* Console Output & Code Snippets */}
                        <div className="glass-card rounded-2xl p-6 flex flex-col h-[460px]">
                          <div className="flex justify-between items-center mb-3">
                            <h3 className="font-display font-semibold text-lg">Inference API Console Response</h3>
                            <button 
                              onClick={() => {
                                navigator.clipboard.writeText(apiLogs);
                                alert("Copied logs to clipboard.");
                              }}
                              className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-text-muted hover:text-foreground hover:bg-white/10 transition cursor-pointer"
                              title="Copy Output"
                            >
                              <Copy className="w-4.5 h-4.5" />
                            </button>
                          </div>
                          <div className="flex-grow bg-[#090b10] border border-border-custom rounded-xl p-4 font-mono text-[10px] text-accent overflow-y-auto leading-normal select-text">
                            {apiLogs === "" ? (
                              <div className="text-text-muted text-center mt-20">Awaiting invocation trigger...</div>
                            ) : (
                              <pre className="whitespace-pre-wrap">{apiLogs}</pre>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Code Snippets Section */}
                      <div className="glass-card rounded-2xl p-6">
                        <h3 className="font-display font-semibold text-lg mb-3">Integration Snippets</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="text-xs font-semibold text-text-muted mb-2">Python Invocation</div>
                            <div className="bg-[#090b10] border border-border-custom rounded-xl p-4 font-mono text-[10px] text-accent select-text">
                              <pre>{`import requests

url = "https://api.sageflow.io/v1/endpoints/${dataset.name.replace(".csv", "")}-endpoint"
headers = {
    "X-API-Key": "sf_live_***",
    "Content-Type": "application/json"
}
payload = ${JSON.stringify(apiInputs, null, 4)}

response = requests.post(url, json=payload, headers=headers)
print(response.json())`}</pre>
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-text-muted mb-2">cURL CLI Invocation</div>
                            <div className="bg-[#090b10] border border-border-custom rounded-xl p-4 font-mono text-[10px] text-accent select-text">
                              <pre>{`curl -X POST https://api.sageflow.io/v1/endpoints/${dataset.name.replace(".csv", "")}-endpoint \\
  -H "X-API-Key: sf_live_***" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(apiInputs)}'`}</pre>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: MONITORING */}
                  {activeTab === "monitoring" && dataset && (
                    <div className="flex flex-col gap-6">
                      {/* Top line state indicators */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-semibold text-text-muted uppercase">Endpoint Status</div>
                            <div className="text-base font-bold mt-0.5 text-foreground">InService (Healthy)</div>
                          </div>
                          <span className="w-3.5 h-3.5 bg-success rounded-full animate-pulse shadow-[0_0_10px_var(--success)]"></span>
                        </div>
                        <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-semibold text-text-muted uppercase">Concept Drift Violation</div>
                            <div className="text-base font-bold mt-0.5 text-success">0 violations detected</div>
                          </div>
                          <span className="w-3.5 h-3.5 bg-success rounded-full shadow-[0_0_10px_var(--success)]"></span>
                        </div>
                        <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-semibold text-text-muted uppercase">Active Model</div>
                            <div className="text-xs font-mono font-bold mt-1 text-primary truncate max-w-[180px]">{dataset.name.replace(".csv", "")}-classifier-v1</div>
                          </div>
                          <CheckCircle2 className="w-5 h-5 text-success" />
                        </div>
                      </div>

                      {/* Dual Grid graphs */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="glass-card rounded-2xl p-6">
                          <h4 className="font-display font-semibold text-base mb-4">Endpoint Inference Latency (ms)</h4>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={MONITORING_HISTORY}>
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

                        <div className="glass-card rounded-2xl p-6">
                          <h4 className="font-display font-semibold text-base mb-4">Model Monitor Feature Drift Index</h4>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={MONITORING_HISTORY}>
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
                                <Area type="monotone" dataKey="drift" stroke="var(--primary)" fillOpacity={1} fill="url(#colorDrift)" name="Stability Index" />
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
                      <div className="glass-card rounded-2xl p-6">
                        <h3 className="font-display font-semibold text-lg mb-4">AWS IAM & Credentials configuration</h3>
                        <form className="flex flex-col gap-4">
                          <div className="flex flex-col gap-1">
                            <label className="text-xs font-semibold text-text-muted">SageMaker Execution Role ARN</label>
                            <input type="text" value="arn:aws:iam::123456789012:role/SageFlowSageMakerExecutionRole" readOnly className="w-full bg-[#121622] border border-border-custom rounded-lg p-2.5 text-xs font-mono outline-none text-foreground focus:border-primary" />
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1">
                              <label className="text-xs font-semibold text-text-muted">AWS Access Key ID</label>
                              <input type="password" value="AKIADUMMYACCESSKEYID" readOnly className="w-full bg-[#121622] border border-border-custom rounded-lg p-2.5 text-xs font-mono outline-none text-foreground focus:border-primary" />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-xs font-semibold text-text-muted">AWS Secret Access Key</label>
                              <input type="password" value="DUMMYSECRETACCESSKEYDATAVALUE" readOnly className="w-full bg-[#121622] border border-border-custom rounded-lg p-2.5 text-xs font-mono outline-none text-foreground focus:border-primary" />
                            </div>
                          </div>
                        </form>
                      </div>

                      <div className="glass-card rounded-2xl p-6">
                        <h3 className="font-display font-semibold text-lg mb-4">GitHub Action Secrets Integrations</h3>
                        <div className="flex justify-between items-center p-3.5 bg-white/2 border border-border-custom rounded-xl mb-3">
                          <div>
                            <div className="text-xs font-bold text-foreground">GitHub repo Status</div>
                            <div className="text-[11px] text-text-muted mt-1">Bound repo: yeshrutha/TradingBot</div>
                          </div>
                          <span className="text-xs text-success font-semibold">CONNECTED</span>
                        </div>
                      </div>

                      <button className="w-full bg-primary text-white py-3 rounded-xl font-bold hover:scale-101 transition shadow-lg shadow-primary-glow btn-glow cursor-pointer">
                        Save Configuration Changes
                      </button>
                    </div>
                  )}
                </>
              )}

            </div>
          </main>
        </div>
      )}
    </div>
  );
}
